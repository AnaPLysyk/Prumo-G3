import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { semearClienteEmDemonstracao } = await import('../../../../../backend/sites-gerados/modelos-e-exemplos/semear-cliente-demonstracao.ts')

const repositorio = new RepositorioPlataformaEmMemoria()
const EMAIL = 'cliente-demo@teste.local'
const SENHA = 'senha-de-teste-123'
const auth = (token) => ({ authorization: `Bearer ${token}` })
let app
let tokenAdmin
let cliente

const listarClientes = async () => (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/clientes', headers: auth(tokenAdmin) })).json()
const doCliente = async (email = EMAIL) => (await listarClientes()).find((item) => item.email === email)
const confirmarCompra = (id, corpo, token = tokenAdmin) => app.inject({ method: 'POST', url: `/api/v1/admin/comercial/clientes/${id}/confirmar-compra`, headers: auth(token), payload: corpo })

before(async () => {
  app = await buildApp({
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) }, gerarCodigo: () => '123456' },
  })
  await app.ready()
  const entrada = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'admin@teste.local', password: 'senha-forte-da-admin-local' } })
  tokenAdmin = entrada.json().accessToken
  const pix = await app.inject({ method: 'PUT', url: '/api/v1/admin/comercial/pix', headers: auth(tokenAdmin), payload: { chave: 'pix@teste.local', nomeRecebedor: 'Prumo G3 Teste', cidade: 'Sao Paulo' } })
  assert.equal(pix.statusCode, 200, pix.body)
})

after(async () => { await app.close() })

test('semear sem senha ou com senha curta não cria a conta', async () => {
  await assert.rejects(() => semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo' }), /CLIENTE_SENHA/)
  await assert.rejects(() => semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', senha: 'curta' }), /CLIENTE_SENHA/)
  await assert.rejects(() => semearClienteEmDemonstracao(repositorio, { email: 'sem-arroba', nome: 'x', senha: SENHA }), /e-mail válido/)
  assert.equal(await repositorio.buscarUsuarioPorEmail(EMAIL), undefined)
})

test('semear cria a conta já verificada e em demonstração comercial, e é idempotente', async () => {
  const primeira = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', senha: SENHA, modelo: 'barbearia' })
  assert.deepEqual(primeira, { email: EMAIL, contaCriada: true, demonstracaoIniciada: true, siteMontado: true, prototipoCriado: false, midiasImportadas: 0 })
  const segunda = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', senha: 'outra-senha-qualquer', modelo: 'barbearia' })
  assert.deepEqual(segunda, { email: EMAIL, contaCriada: false, demonstracaoIniciada: false, siteMontado: false, prototipoCriado: false, midiasImportadas: 0 })

  // A senha da primeira criação continua valendo; o script nunca troca senha de conta existente.
  const login = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: EMAIL, password: SENHA } })
  assert.equal(login.statusCode, 200, login.body)
  cliente = login.json()
  const rascunho = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(cliente.accessToken) })
  assert.equal(rascunho.statusCode, 200, rascunho.body)
  assert.equal(rascunho.json().conteudo.website.segmento, 'barbearia')
  assert.ok(rascunho.json().conteudo.website.paginas[0].secoes.length >= 6, 'o rascunho nasce com as seções da ideia')

  const linha = await doCliente()
  assert.equal(linha.demonstracaoComercial, true)
  assert.equal(linha.acesso.origem, 'cortesia')
  assert.equal(linha.acesso.limiteDeSitesPublicados, 5)
  assert.equal(linha.cortesias[0].tipo, 'demonstracao_comercial')
})

test('confirmar a compra converte a demonstração em assinatura ativa com próximo vencimento', async () => {
  const id = (await doCliente()).id
  const resposta = await confirmarCompra(id, { planoId: 'essencial', referenciaBancaria: 'E2026121015300001' })
  assert.equal(resposta.statusCode, 200, resposta.body)
  const linha = await doCliente()
  assert.equal(linha.demonstracaoComercial, false)
  assert.equal(linha.situacao, 'ativa')
  assert.equal(linha.acesso.origem, 'assinatura')
  assert.ok(Date.parse(linha.proximoVencimento) > Date.now(), 'o próximo pagamento fica no futuro')
  assert.equal(linha.plano.id, 'essencial')
  assert.ok(linha.cortesias[0].revogadaEm, 'a demonstração é encerrada')
  const historico = (await app.inject({ method: 'GET', url: '/api/v1/admin/comercial/auditoria', headers: auth(tokenAdmin) })).json()
  const acoes = historico.map((evento) => evento.acao)
  assert.ok(acoes.includes('demonstracao_concedida'))
  assert.ok(acoes.includes('compra_confirmada'))
})

test('confirmar compra de conta que não está em demonstração responde 404 e exige administradora', async () => {
  const id = (await doCliente()).id
  const sem = await confirmarCompra(id, { planoId: 'essencial', referenciaBancaria: 'E2026121015300002' })
  assert.equal(sem.statusCode, 404)
  assert.equal(sem.json().code, 'DEMONSTRACAO_NAO_ENCONTRADA')
  const comum = await confirmarCompra(id, { planoId: 'essencial', referenciaBancaria: 'E2026121015300003' }, cliente.accessToken)
  assert.equal(comum.statusCode, 403)
})

test('iniciar demonstração por rota exige administradora e justificativa', async () => {
  const id = (await doCliente()).id
  const negada = await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/clientes/${id}/demonstracao`, headers: auth(cliente.accessToken), payload: { justificativa: 'tentativa sem permissão' } })
  assert.equal(negada.statusCode, 403)
  const curta = await app.inject({ method: 'POST', url: `/api/v1/admin/comercial/clientes/${id}/demonstracao`, headers: auth(tokenAdmin), payload: { justificativa: 'x' } })
  assert.equal(curta.statusCode, 400)
})

test('a configuração do seed vem dos argumentos e, sem eles, das variáveis CLIENTE_*', async () => {
  const { lerConfiguracao } = await import('../../../../../backend/sites-gerados/modelos-e-exemplos/semear-cliente-demonstracao.ts')
  assert.deepEqual(lerConfiguracao(['--email=a@b.co', '--nome=Fulano'], { CLIENTE_EMAIL: 'x@y.co', CLIENTE_NOME: 'Outro' }), { email: 'a@b.co', nome: 'Fulano', modelo: 'gunzel' })
  assert.deepEqual(lerConfiguracao([], { CLIENTE_EMAIL: ' x@y.co ', CLIENTE_NOME: 'Outro' }), { email: 'x@y.co', nome: 'Outro', modelo: 'gunzel' })
  assert.equal(lerConfiguracao([], { CLIENTE_SITE: ' Gunzel ' }).modelo, 'gunzel')
  assert.deepEqual(lerConfiguracao([], {}), { email: '', nome: '', modelo: 'gunzel' })
})

test('com CLIENTE_SITE=gunzel o rascunho só de modelo vira o site do Gunzel, e depois de editado nunca mais é trocado', async () => {
  const lerSite = async () => (await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: auth(cliente.accessToken) })).json()
  const troca = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  assert.equal(troca.siteMontado, true)
  assert.equal(troca.prototipoCriado, true, 'a primeira semeadura do Gunzel também cria o site do protótipo')
  let rascunho = await lerSite()
  assert.equal(rascunho.conteudo.website.nome, 'Gunzel Barber')
  assert.equal(rascunho.conteudo.website.paginas[0].secoes[0].id, 'gunzel-inicio')
  const repetida = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  assert.equal(repetida.siteMontado, false, 'o site do Gunzel não é gravado de novo por cima do que está lá')
  // Uma edição da pessoa (componente que deixa de ser exemplo) já seria preservada: simulada aqui marcando um exemplo.
  const website = rascunho.conteudo.website
  website.paginas[0].secoes[0].componentes[0].exemplo = true
  const salvo = await app.inject({ method: 'PUT', url: '/api/v1/me/sites/rascunho', headers: auth(cliente.accessToken), payload: { revisaoEsperada: rascunho.revisao, conteudo: { ...rascunho.conteudo, website }, publicado: false } })
  assert.equal(salvo.statusCode, 200, salvo.body)
  const mista = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  assert.equal(mista.siteMontado, false, 'rascunho com trabalho da pessoa não é trocado')
})

test('o segundo site da conta traz o protótipo incorporado, fica em rascunho e não é recriado nas semeaduras seguintes', async () => {
  const usuario = await repositorio.buscarUsuarioPorEmail(EMAIL)
  const sites = await repositorio.listarPortfoliosDoUsuario(usuario.id)
  const proto = sites.filter((site) => site.conteudo.website?.nome === 'Gunzel Barber · Protótipo v36')
  assert.equal(proto.length, 1, 'um único site do protótipo, criado na primeira semeadura')
  const incorporado = proto[0].conteudo.website.paginas[0].secoes[0].componentes.find((item) => item.tipo === 'incorporar')
  assert.equal(incorporado.link, '/prototipos/gunzel-barber.html?vista=site')
  assert.ok(incorporado.itens.includes('nome | Gunzel Barber') && incorporado.itens.includes('modulo.fidelidade | sim'), 'os ajustes do protótipo já vêm preenchidos em Conteúdo')
  assert.equal(incorporado.exemplo, false)
  const repetido = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  assert.equal(repetido.prototipoCriado, false)
  assert.equal((await repositorio.listarPortfoliosDoUsuario(usuario.id)).length, sites.length)
})

test('o site do protótipo que ainda é só o botão antigo passa a incorporar o protótipo; o que foi mexido não é tocado', async () => {
  const usuario = await repositorio.buscarUsuarioPorEmail(EMAIL)
  const [proto] = (await repositorio.listarPortfoliosDoUsuario(usuario.id)).filter((site) => site.conteudo.website?.nome === 'Gunzel Barber · Protótipo v36')
  const antigo = structuredClone(proto.conteudo.website)
  antigo.paginas[0].secoes[0].componentes = [{ ...antigo.paginas[0].secoes[0].componentes[0], tipo: 'botao', titulo: 'Abrir o protótipo', link: 'https://prumog3.onrender.com/prototipos/gunzel-barber.html' }]
  await repositorio.salvarPortfolio(usuario.id, proto.revisao, { ...proto.conteudo, website: antigo }, 'rascunho', proto.endereco)
  const trocado = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  assert.equal(trocado.prototipoCriado, true, 'a versão antiga (só botão) é trocada pela que incorpora o protótipo')
  const [depois] = (await repositorio.listarPortfoliosDoUsuario(usuario.id)).filter((site) => site.conteudo.website?.nome === 'Gunzel Barber · Protótipo v36')
  assert.ok(depois.conteudo.website.paginas[0].secoes[0].componentes.some((item) => item.tipo === 'incorporar'))
  assert.equal(depois.endereco, proto.endereco, 'continua o mesmo site, no mesmo endereço')
  const mexido = structuredClone(depois.conteudo.website)
  mexido.paginas[0].secoes[0].componentes.push({ ...mexido.paginas[0].secoes[0].componentes[0], id: 'extra', tipo: 'texto', texto: 'Anotação da dona' })
  await repositorio.salvarPortfolio(usuario.id, depois.revisao, { ...depois.conteudo, website: mexido }, 'rascunho', depois.endereco)
  const intacto = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  assert.equal(intacto.prototipoCriado, false)
})

test('o site do protótipo que ficou sem nenhuma seção volta a incorporar o protótipo', async () => {
  const usuario = await repositorio.buscarUsuarioPorEmail(EMAIL)
  const [proto] = (await repositorio.listarPortfoliosDoUsuario(usuario.id)).filter((site) => site.conteudo.website?.nome === 'Gunzel Barber · Protótipo v36')
  const vazio = structuredClone(proto.conteudo.website)
  vazio.paginas[0].secoes = []
  await repositorio.salvarPortfolio(usuario.id, proto.revisao, { ...proto.conteudo, website: vazio }, 'rascunho', proto.endereco)
  const refeito = await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  assert.equal(refeito.prototipoCriado, true)
  const [depois] = (await repositorio.listarPortfoliosDoUsuario(usuario.id)).filter((site) => site.conteudo.website?.nome === 'Gunzel Barber · Protótipo v36')
  assert.equal(depois.endereco, proto.endereco)
  assert.deepEqual(depois.conteudo.website.paginas[0].secoes[0].componentes.map((item) => item.tipo), ['incorporar'])
})

test('site do protótipo que estava no ar e vazio volta ao ar com o protótipo; o que não estava publicado fica em rascunho', async () => {
  const usuario = await repositorio.buscarUsuarioPorEmail(EMAIL)
  const [proto] = (await repositorio.listarPortfoliosDoUsuario(usuario.id)).filter((site) => site.conteudo.website?.nome === 'Gunzel Barber · Protótipo v36')
  const vazio = structuredClone(proto.conteudo.website)
  vazio.paginas[0].secoes = []
  const publicadoVazio = await repositorio.salvarPortfolio(usuario.id, proto.revisao, { ...proto.conteudo, website: vazio }, 'publicar', proto.endereco)
  assert.equal(publicadoVazio.publicado, true)
  await semearClienteEmDemonstracao(repositorio, { email: EMAIL, nome: 'Cliente Demo', modelo: 'gunzel' })
  const [no_ar] = (await repositorio.listarPortfoliosDoUsuario(usuario.id)).filter((site) => site.conteudo.website?.nome === 'Gunzel Barber · Protótipo v36')
  assert.equal(no_ar.publicado, true)
  assert.deepEqual(no_ar.conteudoPublicado.website.paginas[0].secoes[0].componentes.map((item) => item.tipo), ['incorporar'], 'o visitante volta a ver o protótipo')
})

test('o Gunzel recebe no banco as 146 fotos e os 4 vídeos do protótipo, sem repetir ao semear de novo', async () => {
  const email = 'gunzel-midias@teste.local'
  const primeira = await semearClienteEmDemonstracao(repositorio, { email, nome: 'Gunzel Midias', senha: SENHA, modelo: 'gunzel' })
  assert.equal(primeira.midiasImportadas, 150)
  const usuario = await repositorio.buscarUsuarioPorEmail(email)
  const biblioteca = await repositorio.listarMidias(usuario.id)
  assert.equal(biblioteca.length, 150)
  assert.equal(biblioteca.filter((midia) => midia.categoria === 'video').length, 4)
  assert.equal(biblioteca.filter((midia) => midia.categoria === 'foto').length, 146)
  assert.ok(biblioteca.every((midia) => midia.procedencia === 'prototipo' && midia.largura > 0 && midia.altura > 0 && midia.descricao))
  assert.ok(biblioteca.filter((midia) => midia.categoria === 'video').every((midia) => midia.formato === 'video/mp4' && midia.duracaoMs > 3000 && midia.largura === 288 && midia.altura === 512))
  assert.ok(biblioteca.some((midia) => midia.nome === 'Equipe · Gustavo') && biblioteca.some((midia) => midia.nome === 'Destaque · Kids'))

  // A pessoa troca o nome de uma mídia; rodar o seed de novo não repete nem desfaz.
  await repositorio.atualizarDadosDaMidia(biblioteca[0].id, usuario.id, { nome: 'Meu nome' })
  const segunda = await semearClienteEmDemonstracao(repositorio, { email, nome: 'Gunzel Midias', senha: SENHA, modelo: 'gunzel' })
  assert.equal(segunda.midiasImportadas, 0)
  const depois = await repositorio.listarMidias(usuario.id)
  assert.equal(depois.length, 150)
  assert.ok(depois.some((midia) => midia.nome === 'Meu nome'))

  // Modelo genérico da barbearia não importa mídia do Gunzel.
  const outro = await semearClienteEmDemonstracao(repositorio, { email: 'barbearia-generica@teste.local', nome: 'Outra', senha: SENHA, modelo: 'barbearia' })
  assert.equal(outro.midiasImportadas, 0)
})
