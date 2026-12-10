import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
const contas = {}
let app
let tokenAdmin
let ip = 0
const DIA_MS = 24 * 60 * 60 * 1000
const auth = (token) => ({ authorization: `Bearer ${token}` })

async function criarConta(chave) {
  const email = `${chave}@teste.local`
  await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: `203.0.113.${++ip}`, payload: { nome: `Conta ${chave}`, email, password: 'senha-segura-123' } })
  const resposta = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
  assert.equal(resposta.statusCode, 200, resposta.body)
  contas[chave] = { token: resposta.json().accessToken, id: resposta.json().usuario.id }
}

const solicitar = (chave, planoId) => app.inject({
  method: 'POST', url: '/api/v1/me/assinatura/pagamentos', headers: auth(contas[chave].token),
  payload: { ...(planoId === undefined ? {} : { planoId }), aceitouAssinatura: true },
})
const informar = (chave, id) => app.inject({ method: 'POST', url: `/api/v1/me/assinatura/pagamentos/${id}/informar`, headers: auth(contas[chave].token), payload: { nomePagador: `Conta ${chave}` } })
const confirmar = (id) => app.inject({ method: 'POST', url: `/api/v1/admin/comercial/pagamentos/${id}/confirmar`, headers: auth(tokenAdmin), payload: { referenciaBancaria: `REF-${id}` } })
const editarPlano = (id, dados, token = tokenAdmin) => app.inject({ method: 'PUT', url: `/api/v1/admin/comercial/planos/${id}`, headers: auth(token), payload: dados })
const listarPlanos = (token = tokenAdmin) => app.inject({ method: 'GET', url: '/api/v1/admin/comercial/planos', headers: auth(token) })
const minhaAssinatura = (chave) => app.inject({ method: 'GET', url: '/api/v1/me/assinatura', headers: auth(contas[chave].token) })
const historico = async () => (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/auditoria', headers: auth(tokenAdmin) })).json()

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) }, gerarCodigo: () => '123456' },
  })
  await app.ready()
  for (const chave of ['cliente', 'designer', 'manutencao', 'troca', 'preco', 'novo', 'legado']) await criarConta(chave)
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  const pix = await app.inject({
    method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin),
    payload: { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo' },
  })
  assert.equal(pix.statusCode, 200, pix.body)
  for (const id of ['designer', 'designer-manutencao']) {
    const plano = await repositorio.buscarPlano(id)
    await repositorio.salvarPlano({ ...plano, disponivel: true })
  }
  // Assinatura legada no Profissional (plano que saiu da vitrine): a renovação não pode quebrar.
  const instante = new Date().toISOString()
  await repositorio.salvarAssinatura({
    id: randomUUID(), usuarioId: contas.legado.id, planoId: 'profissional', valorCentavos: 2990,
    periodicidade: 'mensal', limiteSitesPublicados: 1, status: 'ativa',
    proximoVencimento: new Date(Date.now() + 10 * DIA_MS).toISOString(), criadaEm: instante, atualizadaEm: instante,
  })
})

after(async () => app.close())

test('vitrine semeia o plano atual de R$ 19,90 e mantém planos legados administráveis', async () => {
  const resposta = await listarPlanos()
  assert.equal(resposta.statusCode, 200, resposta.body)
  const planos = Object.fromEntries(resposta.json().map((plano) => [plano.id, plano]))
  assert.equal(planos.gratuito.valorCentavos, 0)
  assert.equal(planos.essencial.valorCentavos, 1990)
  assert.equal(planos.essencial.nome, 'Site no ar')
  assert.equal(planos.designer.valorCentavos, 4990)
  assert.equal(planos['designer-manutencao'].valorCentavos, 9990)
  assert.equal(planos.designer.nome, 'Sob medida')
  assert.equal(planos['designer-manutencao'].nome, 'Sob medida + manutenção')
  assert.equal(planos.profissional.disponivel, false)
  assert.equal(planos.essencial.limiteSitesPublicados, 1)
  assert.equal(planos['designer-manutencao'].limiteManutencao, 4)
  assert.equal(planos.designer.valorCriacaoCentavos, 0)
  assert.ok(planos.essencial.servicosInclusos.includes('Hospedagem incluída'))
  assert.ok(planos.designer.servicosInclusos.includes('Criação personalizada pela equipe G3'))
  assert.ok(planos['designer-manutencao'].servicosInclusos.includes('Criação personalizada pela equipe G3'))
  assert.deepEqual(planos.gratuito.servicosInclusos, [])

  const minha = (await minhaAssinatura('cliente')).json()
  assert.equal(minha.oferta.id, 'essencial')
  assert.deepEqual(minha.ofertas.map((plano) => plano.id), ['essencial', 'designer', 'designer-manutencao'])
})

test('contratação explícita de Sob medida e Sob medida + manutenção cobra o valor do plano escolhido', async () => {
  const designer = await solicitar('designer', 'designer')
  assert.equal(designer.statusCode, 200, designer.body)
  const cobranca = designer.json()
  assert.equal(cobranca.pagamento.valorCentavos, 4990)
  assert.ok(cobranca.brCode.payload.includes('49.90'), cobranca.brCode.payload)
  const assinatura = await repositorio.buscarAssinatura(contas.designer.id)
  assert.equal(assinatura.planoId, 'designer')
  assert.equal(assinatura.valorCentavos, 4990)
  assert.equal((await informar('designer', cobranca.pagamento.id)).statusCode, 200)
  assert.equal((await confirmar(cobranca.pagamento.id)).statusCode, 200)

  const manutencao = await solicitar('manutencao', 'designer-manutencao')
  assert.equal(manutencao.statusCode, 200, manutencao.body)
  assert.equal(manutencao.json().pagamento.valorCentavos, 9990)
  assert.ok(manutencao.json().brCode.payload.includes('99.90'))
})

test('renovação sem planoId mantém o plano contratado, inclusive o legado fora da vitrine', async () => {
  const renovacao = await solicitar('designer')
  assert.equal(renovacao.statusCode, 200, renovacao.body)
  assert.equal(renovacao.json().pagamento.valorCentavos, 4990)
  assert.equal((await repositorio.buscarAssinatura(contas.designer.id)).planoId, 'designer')

  const legado = await solicitar('legado')
  assert.equal(legado.statusCode, 200, legado.body)
  assert.equal(legado.json().pagamento.valorCentavos, 2990)
  assert.equal((await repositorio.buscarAssinatura(contas.legado.id)).planoId, 'profissional')
})

test('trocar de plano com cobrança aberta responde 409 e a solicitação aberta é reutilizada', async () => {
  const aberta = await solicitar('troca')
  assert.equal(aberta.statusCode, 200, aberta.body)
  const troca = await solicitar('troca', 'designer')
  assert.equal(troca.statusCode, 409, troca.body)
  assert.equal(troca.json().code, 'SOLICITACAO_ABERTA')
  const deNovo = await solicitar('troca')
  assert.equal(deNovo.statusCode, 200)
  assert.equal(deNovo.json().pagamento.id, aberta.json().pagamento.id)
})

test('plano indisponível ou inexistente não aceita nova contratação', async () => {
  const legado = await solicitar('cliente', 'profissional')
  assert.equal(legado.statusCode, 400, legado.body)
  assert.equal(legado.json().code, 'PLANO_INDISPONIVEL')
  const inventado = await solicitar('cliente', 'plano-inventado')
  assert.equal(inventado.statusCode, 400)
  assert.equal(inventado.json().code, 'PLANO_INDISPONIVEL')
})

test('editar o preço do plano não muda a assinatura existente; nova contratação usa o preço novo', async () => {
  const solicitacao = await solicitar('preco')
  assert.equal(solicitacao.statusCode, 200, solicitacao.body)
  const id = solicitacao.json().pagamento.id
  assert.equal((await informar('preco', id)).statusCode, 200)
  assert.equal((await confirmar(id)).statusCode, 200)
  assert.equal((await minhaAssinatura('preco')).json().valorCentavos, 1990)

  const edicao = await editarPlano('essencial', { valorCentavos: 3990 })
  assert.equal(edicao.statusCode, 200, edicao.body)
  assert.equal(edicao.json().valorCentavos, 3990)
  // Contrato existente preservado: a assinatura guarda a própria cópia do valor.
  assert.equal((await minhaAssinatura('preco')).json().valorCentavos, 1990)
  assert.equal((await repositorio.buscarAssinatura(contas.preco.id)).valorCentavos, 1990)
  // Nova contratação já usa o preço novo.
  const nova = await solicitar('novo')
  assert.equal(nova.statusCode, 200, nova.body)
  assert.equal(nova.json().pagamento.valorCentavos, 3990)

  const eventos = await historico()
  const evento = eventos.find((item) => item.acao === 'plano_alterado' && item.alvo === 'essencial')
  assert.ok(evento, 'auditoria do plano_alterado')
  assert.equal(evento.detalhes.antes.valorCentavos, 1990)
  assert.equal(evento.detalhes.depois.valorCentavos, 3990)
  assert.equal((await editarPlano('essencial', { valorCentavos: 1990 })).statusCode, 200)
})

test('admin configura criação inicial, limite de manutenção e serviços inclusos, com auditoria', async () => {
  const edicao = await editarPlano('designer', {
    valorCriacaoCentavos: 15000, limiteManutencao: 6,
    servicosInclusos: ['Criação personalizada', 'Identidade visual', 'Ajustes finos'],
  })
  assert.equal(edicao.statusCode, 200, edicao.body)
  const plano = edicao.json()
  assert.equal(plano.valorCriacaoCentavos, 15000)
  assert.equal(plano.limiteManutencao, 6)
  assert.deepEqual(plano.servicosInclusos, ['Criação personalizada', 'Identidade visual', 'Ajustes finos'])
  // A criação inicial aparece para a pessoa, mas não entra na cobrança mensal.
  const minha = (await minhaAssinatura('cliente')).json()
  const ofertaDesigner = minha.ofertas.find((item) => item.id === 'designer')
  assert.equal(ofertaDesigner.valorCriacaoCentavos, 15000)
  assert.equal(ofertaDesigner.valorCentavos, 4990)

  const eventos = await historico()
  const evento = eventos.find((item) => item.acao === 'plano_alterado' && item.alvo === 'designer')
  assert.ok(evento)
  assert.equal(evento.detalhes.antes.valorCriacaoCentavos, 0)
  assert.equal(evento.detalhes.depois.valorCriacaoCentavos, 15000)
  assert.equal(evento.detalhes.depois.limiteManutencao, 6)
  assert.deepEqual(evento.detalhes.depois.servicosInclusos, ['Criação personalizada', 'Identidade visual', 'Ajustes finos'])
  assert.equal((await editarPlano('designer', { valorCriacaoCentavos: 0, limiteManutencao: 0 })).statusCode, 200)
})

test('validações dos novos campos recusam valores inválidos e protegem o Gratuito', async () => {
  for (const dados of [
    { valorCriacaoCentavos: -1 },
    { limiteManutencao: 51 },
    { limiteManutencao: 1.5 },
    { servicosInclusos: ['x'] },
    // Objeto não coage para lista (o ajv coage string→array, mas objeto não): schema recusa.
    { servicosInclusos: { nome: 'Serviço' } },
    { servicosInclusos: Array.from({ length: 9 }, (_, i) => `Serviço ${i + 1}`) },
  ]) {
    const resposta = await editarPlano('designer', dados)
    assert.equal(resposta.statusCode, 400, JSON.stringify(dados) + ' → ' + resposta.body)
  }
  const criacaoNoGratuito = await editarPlano('gratuito', { valorCriacaoCentavos: 100 })
  assert.equal(criacaoNoGratuito.statusCode, 400)
  assert.equal(criacaoNoGratuito.json().code, 'PLANO_INVALIDO')
  const manutencaoNoGratuito = await editarPlano('gratuito', { limiteManutencao: 2 })
  assert.equal(manutencaoNoGratuito.statusCode, 400)
  assert.equal(manutencaoNoGratuito.json().code, 'PLANO_INVALIDO')
})

test('conta comum não lista nem edita planos', async () => {
  const listagem = await listarPlanos(contas.cliente.token)
  assert.equal(listagem.statusCode, 403)
  const edicao = await editarPlano('essencial', { disponivel: true }, contas.cliente.token)
  assert.equal(edicao.statusCode, 403)
})

test('permissões de cardápio e WhatsApp bloqueiam publicação no servidor, sem perder rascunho ou publicação anterior', async () => {
  await criarConta('recursos-plano')
  const chave='recursos-plano'
  const token=contas[chave].token
  const planoOriginal=await repositorio.buscarPlano('essencial')
  const {criarSiteAcaiDaThais}=await import('../../../../../frontend/sites-gerados/modelos/modelo-acai-da-thais.ts')
  const {configDoWhatsappPadrao}=await import('../../../../../frontend/sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido.ts')
  const get=async()=> (await app.inject({method:'GET',url:'/api/v1/me/sites/rascunho',headers:auth(token)})).json()
  const salvar=(site,publicado)=>app.inject({method:'PUT',url:'/api/v1/me/sites/rascunho?endereco='+site.endereco,headers:auth(token),payload:{revisaoEsperada:site.revisao,conteudo:site.conteudo,publicado}})
  try {
    const cobranca=await solicitar(chave,'essencial')
    assert.equal(cobranca.statusCode,200,cobranca.body)
    const id=cobranca.json().pagamento.id
    assert.equal((await informar(chave,id)).statusCode,200)
    assert.equal((await confirmar(id)).statusCode,200)
    const site=await get()
    assert.equal((await salvar(site,true)).statusCode,200)
    const anterior=await get()
    const documento=criarSiteAcaiDaThais()
    documento.paginas[0].secoes[1].componentes.push({id:'zap-teste',tipo:'whatsapp',titulo:'WhatsApp',texto:'',link:'',midia:'',itens:[],preco:'',whatsapp:configDoWhatsappPadrao('5511999998888')})
    anterior.conteudo.website=documento
    const bloqueio=await editarPlano('essencial',{cardapioDisponivel:false,whatsappDisponivel:false})
    assert.equal(bloqueio.statusCode,200,bloqueio.body)
    assert.equal(bloqueio.json().cardapioDisponivel,false)
    assert.equal(bloqueio.json().whatsappDisponivel,false)
    assert.equal((await editarPlano('essencial',{cardapioDisponivel:true},token)).statusCode,403)
    const rascunho=await salvar(anterior,false)
    assert.equal(rascunho.statusCode,200,rascunho.body)
    const negada=await salvar(rascunho.json(),true)
    assert.equal(negada.statusCode,403,negada.body)
    assert.equal(negada.json().code,'RECURSO_NAO_INCLUSO')
    assert.match(negada.json().message,/cardápio/)
    assert.equal((await get()).revisao,rascunho.json().revisao)
    assert.equal((await get()).publicado,true)
    assert.equal((await get()).alteracoesNaoPublicadas,true)
    assert.equal((await editarPlano('essencial',{cardapioDisponivel:true})).statusCode,200)
    const negadaZap=await salvar(await get(),true)
    assert.equal(negadaZap.statusCode,403,negadaZap.body)
    assert.match(negadaZap.json().message,/WhatsApp/)
    assert.equal((await editarPlano('essencial',{whatsappDisponivel:true})).statusCode,200)
    const liberada=await salvar(await get(),true)
    assert.equal(liberada.statusCode,200,liberada.body)
    assert.equal(liberada.json().alteracoesNaoPublicadas,false)
    const {criarComponente}=await import('../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts')
    for (const [tipo,campo,rotulo] of [['missoes','gamificacaoDisponivel','gamificação'],['cena-3d','cena3dDisponivel','cenas 3D'],['fluxo','efeitosDisponiveis','efeitos avançados']]) {
      const atual=await get()
      const elemento=criarComponente(tipo)
      const container=criarComponente('container')
      container.filhos=[elemento]
      atual.conteudo.website.paginas[0].secoes[0].componentes.push(container)
      assert.equal((await editarPlano('essencial',{[campo]:false})).statusCode,200)
      const r=await salvar(atual,false)
      assert.equal(r.statusCode,200,r.body)
      const bloqueado=await salvar(r.json(),true)
      assert.equal(bloqueado.statusCode,403,bloqueado.body)
      assert.equal(bloqueado.json().code,'RECURSO_NAO_INCLUSO')
      assert.ok(bloqueado.json().message.includes(rotulo),bloqueado.body)
      assert.equal((await editarPlano('essencial',{[campo]:true})).statusCode,200)
      const publicado=await salvar(await get(),true)
      assert.equal(publicado.statusCode,200,publicado.body)
    }
    const particulas=await get()
    particulas.conteudo.website.aparencia.fragmentos={ativo:true}
    assert.equal((await editarPlano('essencial',{efeitosDisponiveis:false})).statusCode,200)
    const negadaParticulas=await salvar(particulas,true)
    assert.equal(negadaParticulas.statusCode,403,negadaParticulas.body)
    assert.ok(negadaParticulas.json().message.includes('partículas'))
    assert.equal((await editarPlano('essencial',{efeitosDisponiveis:true})).statusCode,200)
    assert.equal((await salvar(particulas,true)).statusCode,200)
    const eventos=await historico()
    assert.ok(eventos.some(e=>e.acao==='plano_alterado'&&e.detalhes.depois.cardapioDisponivel===false&&e.detalhes.depois.whatsappDisponivel===false))
  }finally{await repositorio.salvarPlano(planoOriginal)}
})

test('cota de IA é administrável, auditada e desativada por padrão',async()=>{
 const anterior=await repositorio.buscarPlano('essencial')
 try{
  assert.equal(anterior.limiteGeracoesIA??0,0)
  assert.equal((await editarPlano('essencial',{limiteGeracoesIA:101})).statusCode,400)
  assert.equal((await editarPlano('gratuito',{limiteGeracoesIA:1})).statusCode,400)
  assert.equal((await editarPlano('essencial',{limiteGeracoesIA:10},contas.cliente.token)).statusCode,403)
  const salvo=await editarPlano('essencial',{limiteGeracoesIA:10})
  assert.equal(salvo.statusCode,200,salvo.body)
  assert.equal(salvo.json().limiteGeracoesIA,10)
  assert.equal((await repositorio.buscarPlano('essencial')).limiteGeracoesIA,10)
  assert.ok((await historico()).some(e=>e.acao==='plano_alterado'&&e.detalhes.depois.limiteGeracoesIA===10))
 }finally{await repositorio.salvarPlano(anterior)}
})


test('API integrada exige assinatura e autorização de IA sem ativar o provedor',async()=>{
 const anterior=await repositorio.buscarPlano('essencial')
 const cliente=contas.cliente
 const assinatura=await repositorio.buscarAssinatura(cliente.id)
 const clientes=process.env.PRUMO_IA_CLIENTES_ATIVA
 const geracao=process.env.PRUMO_IA_GERACAO_ATIVA
 const enviar=token=>app.inject({method:'POST',url:'/api/v1/editor/geracao-ia',headers:auth(token),payload:{modo:'site',pedido:'Crie uma página para QA'}})
 try {
  process.env.PRUMO_IA_GERACAO_ATIVA='false'
  process.env.PRUMO_IA_CLIENTES_ATIVA='true'
  await repositorio.salvarAssinatura({id:randomUUID(),usuarioId:cliente.id,planoId:'essencial',valorCentavos:1990,periodicidade:'mensal',limiteSitesPublicados:1,status:'ativa',proximoVencimento:new Date(Date.now()+DIA_MS).toISOString(),criadaEm:new Date().toISOString(),atualizadaEm:new Date().toISOString()})
  assert.equal((await editarPlano('essencial',{limiteGeracoesIA:2})).statusCode,200)
  const r=await enviar(cliente.token)
  assert.equal(r.statusCode,503,r.body)
  assert.equal(r.json().code,'IA_DESATIVADA')
  const acesso=await app.inject({method:'GET',url:'/api/v1/editor/geracao-ia',headers:auth(cliente.token)})
  assert.equal(acesso.statusCode,200)
  assert.deepEqual(acesso.json(),{disponivel:false,limite:2,usadas:0,restantes:2})
  assert.equal((await editarPlano('essencial',{limiteGeracoesIA:0})).statusCode,200)
  assert.equal((await enviar(cliente.token)).statusCode,403)
 }finally{
  await repositorio.salvarPlano(anterior)
  if(assinatura)await repositorio.salvarAssinatura(assinatura)
  if(clientes===undefined)delete process.env.PRUMO_IA_CLIENTES_ATIVA;else process.env.PRUMO_IA_CLIENTES_ATIVA=clientes
  if(geracao===undefined)delete process.env.PRUMO_IA_GERACAO_ATIVA;else process.env.PRUMO_IA_GERACAO_ATIVA=geracao
 }
})

test('cupom: validade, cálculo no servidor, aceite do valor, concorrência e preço recorrente intacto', async () => {
  await criarConta('cupom-primeira')
  await criarConta('cupom-segunda')
  const cupom={codigo:'G3TESTE30',ativo:true,tipo:'percentual',valor:30,planoId:'essencial',inicio:'',fim:'',primeiraCompra:true}
  const salvar=(dados,token=tokenAdmin)=>app.inject({method:'PUT',url:'/api/v1/admin/comercial/cupons',headers:auth(token),payload:dados})
  const simular=(chave,codigo=cupom.codigo,planoId='essencial')=>app.inject({method:'POST',url:'/api/v1/me/assinatura/cupom',headers:auth(contas[chave].token),payload:{codigo,planoId}})
  const contratar=(chave,valorAceitoCentavos)=>app.inject({method:'POST',url:'/api/v1/me/assinatura/pagamentos',headers:auth(contas[chave].token),payload:{planoId:'essencial',aceitouAssinatura:true,cupomCodigo:cupom.codigo,valorAceitoCentavos}})
  assert.equal((await salvar(cupom,contas['cupom-primeira'].token)).statusCode,403)
  assert.equal((await salvar({...cupom,valor:100})).statusCode,400)
  assert.equal((await salvar({...cupom,fim:new Date(Date.now()-1000).toISOString()})).statusCode,200)
  assert.equal((await simular('cupom-primeira')).statusCode,400)
  assert.equal((await salvar(cupom)).statusCode,200)
  assert.equal((await simular('cupom-primeira','NAOEXISTE')).statusCode,400)
  assert.equal((await simular('cupom-primeira',cupom.codigo,'designer')).statusCode,400)
  const sim=await simular('cupom-primeira','g3teste30')
  assert.equal(sim.statusCode,200,sim.body)
  const preco=await repositorio.buscarPlano('essencial')
  const total=preco.valorCentavos-Math.round(preco.valorCentavos*.3)
  assert.equal(sim.json().totalCentavos,total)
  assert.equal((await contratar('cupom-primeira',1)).statusCode,409)
  assert.equal((await repositorio.listarPagamentos(contas['cupom-primeira'].id)).length,0)
  const respostas=await Promise.all([contratar('cupom-primeira',total),contratar('cupom-primeira',total)])
  assert.ok(respostas.some(r=>r.statusCode===200))
  assert.ok(respostas.every(r=>r.statusCode===200||r.statusCode===409))
  const cobrancas=await repositorio.listarPagamentos(contas['cupom-primeira'].id)
  assert.equal(cobrancas.length,1)
  const p=cobrancas[0]
  assert.equal(p.valorCentavos,total)
  assert.equal(p.cupomCodigo,cupom.codigo)
  assert.equal(p.descontoCentavos,preco.valorCentavos-total)
  assert.equal((await repositorio.buscarAssinatura(contas['cupom-primeira'].id)).valorCentavos,preco.valorCentavos)
  assert.equal((await simular('cupom-primeira')).statusCode,409)
  assert.equal((await informar('cupom-primeira',p.id)).statusCode,200)
  assert.equal((await confirmar(p.id)).statusCode,200)
  assert.equal((await minhaAssinatura('cupom-primeira')).json().valorCentavos,preco.valorCentavos)
  assert.equal((await simular('cupom-primeira')).statusCode,400)
  assert.equal((await contratar('cupom-primeira',total)).statusCode,400)
  assert.equal((await solicitar('cupom-primeira','essencial')).json().pagamento.valorCentavos,preco.valorCentavos)
  assert.equal((await salvar({...cupom,tipo:'fixo',valor:100})).statusCode,200)
  assert.equal((await simular('cupom-segunda')).json().totalCentavos,preco.valorCentavos-100)
  assert.equal((await salvar({...cupom,tipo:'fixo',valor:preco.valorCentavos})).statusCode,200)
  assert.equal((await simular('cupom-segunda')).statusCode,400)
  assert.equal((await salvar({...cupom,ativo:false})).statusCode,200)
  assert.equal((await simular('cupom-segunda')).statusCode,400)
  assert.ok((await historico()).some(e=>e.acao==='cupom_alterado'&&e.alvo===cupom.codigo))
})

test('troca de plano pago nao altera contrato ou limite antes da confirmacao do Pix',async()=>{
  await criarConta('troca-protegida')
  const chave='troca-protegida'
  const inicial=(await solicitar(chave,'essencial')).json().pagamento
  assert.equal((await informar(chave,inicial.id)).statusCode,200)
  assert.equal((await confirmar(inicial.id)).statusCode,200)
  const antes=await repositorio.buscarAssinatura(contas[chave].id)
  const alvo=await repositorio.buscarPlano('designer-manutencao')
  const nova=await solicitar(chave,alvo.id)
  assert.equal(nova.statusCode,200)
  const pagamento=nova.json().pagamento
  assert.equal(pagamento.planoId,alvo.id)
  assert.deepEqual(await repositorio.buscarAssinatura(contas[chave].id),antes)
  const repetir=await solicitar(chave,alvo.id)
  assert.equal(repetir.statusCode,200)
  assert.equal(repetir.json().pagamento.id,pagamento.id)
  assert.equal((await informar(chave,pagamento.id)).statusCode,200)
  assert.deepEqual(await repositorio.buscarAssinatura(contas[chave].id),antes)
  assert.equal((await confirmar(pagamento.id)).statusCode,200)
  const depois=await repositorio.buscarAssinatura(contas[chave].id)
  assert.equal(depois.planoId,alvo.id)
  assert.equal(depois.valorCentavos,alvo.valorCentavos)
  assert.equal(depois.limiteSitesPublicados,alvo.limiteSitesPublicados)
})

test('aceite sem cupom recusa preco desatualizado e preserva cobranca aberta', async () => {
  const chave = 'aceite-preco-normal'
  await criarConta(chave)
  const original = await repositorio.buscarPlano('essencial')
  const contratar = valorAceitoCentavos => app.inject({
    method: 'POST', url: '/api/v1/me/assinatura/pagamentos',
    headers: auth(contas[chave].token),
    payload: { planoId: 'essencial', aceitouAssinatura: true, valorAceitoCentavos },
  })
  try {
    const precoNovo = original.valorCentavos + 100
    assert.equal((await editarPlano('essencial', { valorCentavos: precoNovo })).statusCode, 200)
    const antigo = await contratar(original.valorCentavos)
    assert.equal(antigo.statusCode, 409)
    assert.equal(antigo.json().code, 'PRECO_ALTERADO')
    assert.equal((await repositorio.listarPagamentos(contas[chave].id)).length, 0)
    const aceito = await contratar(precoNovo)
    assert.equal(aceito.statusCode, 200)
    const pagamento = aceito.json().pagamento
    assert.equal(pagamento.valorCentavos, precoNovo)
    assert.equal((await editarPlano('essencial', { valorCentavos: precoNovo + 100 })).statusCode, 200)
    assert.equal((await contratar(precoNovo + 100)).statusCode, 409)
    const reaberto = await contratar(precoNovo)
    assert.equal(reaberto.statusCode, 200)
    assert.equal(reaberto.json().pagamento.id, pagamento.id)
    assert.equal(reaberto.json().pagamento.valorCentavos, precoNovo)
    assert.equal((await repositorio.listarPagamentos(contas[chave].id)).length, 1)
  } finally {
    await repositorio.salvarPlano(original)
  }
})
