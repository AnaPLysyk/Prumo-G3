import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'

const {
  alterarComponenteNaArvore, buscarComponente, caminhoDoComponente, copiaDoComponenteComIdsNovos, inserirComponenteNaArvore,
  localizarComponente, moverComponenteNaArvore, podeColocarDentro, removerComponenteDaArvore, todosOsComponentes,
} = await import('../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts')
const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')

const elemento = (id, tipo = 'texto', extra = {}) => ({ id, tipo, titulo: id, texto: '', link: '', midia: '', itens: [], preco: '', ...extra })

// secao: cartao > [titulo, colunas > [texto-a, texto-b]], botao
const montarLista = () => [
  elemento('cartao', 'cartao', { filhos: [elemento('titulo', 'titulo'), elemento('colunas', 'colunas', { filhos: [elemento('texto-a'), elemento('texto-b')] })] }),
  elemento('botao', 'botao'),
]

// ---------- funções puras do modelo ----------

test('a busca por id acha o elemento em qualquer nível', () => {
  const lista = montarLista()
  assert.equal(buscarComponente(lista, 'botao')?.id, 'botao')
  assert.equal(buscarComponente(lista, 'titulo')?.id, 'titulo')
  assert.equal(buscarComponente(lista, 'texto-b')?.id, 'texto-b', 'neto dentro de colunas dentro de cartão')
  assert.equal(buscarComponente(lista, 'nao-existe'), undefined)
  assert.deepEqual(caminhoDoComponente(lista, 'texto-b').map((item) => item.id), ['cartao', 'colunas', 'texto-b'])
  assert.deepEqual(localizarComponente(lista, 'texto-b')?.paiId, 'colunas')
})

test('alterar, remover e inserir funcionam dentro dos filhos sem mexer no resto', () => {
  const lista = montarLista()
  const alterada = alterarComponenteNaArvore(lista, 'texto-a', (atual) => ({ ...atual, texto: 'novo' }))
  assert.equal(buscarComponente(alterada, 'texto-a')?.texto, 'novo')
  assert.equal(alterada[1], lista[1], 'irmão que não mudou continua o mesmo objeto')
  assert.equal(buscarComponente(lista, 'texto-a')?.texto, '', 'o original não é alterado')

  const semTitulo = removerComponenteDaArvore(lista, 'titulo')
  assert.equal(buscarComponente(semTitulo, 'titulo'), undefined)
  assert.equal(buscarComponente(semTitulo, 'texto-a')?.id, 'texto-a')

  const sobrouVazio = removerComponenteDaArvore(removerComponenteDaArvore(lista, 'texto-a'), 'texto-b')
  assert.equal('filhos' in buscarComponente(sobrouVazio, 'colunas'), false, 'pai sem filhos volta a não ter o campo')

  const comNovo = inserirComponenteNaArvore(lista, 'colunas', 1, elemento('texto-novo'))
  assert.deepEqual(buscarComponente(comNovo, 'colunas').filhos.map((item) => item.id), ['texto-a', 'texto-novo', 'texto-b'])
})

test('colocar um elemento dentro de um exemplo tira o exemplo do pai', () => {
  const lista = [elemento('cartao', 'cartao', { titulo: 'Cartão', exemplo: true })]
  const resultado = inserirComponenteNaArvore(lista, 'cartao', 0, elemento('texto-novo'))
  assert.equal(resultado[0].exemplo, false)
  assert.equal(resultado[0].titulo, '', 'o texto de modelo sai junto')
  assert.equal(resultado[0].filhos.length, 1)
})

test('mover respeita recipientes, profundidade e não deixa um elemento entrar nele mesmo', () => {
  const lista = montarLista()
  // botão entra no cartão (nível 2): cabe
  const noCartao = moverComponenteNaArvore(lista, 'botao', 'cartao', 2)
  assert.deepEqual(buscarComponente(noCartao, 'cartao').filhos.map((item) => item.id), ['titulo', 'colunas', 'botao'])
  assert.equal(noCartao.length, 1)
  // texto não é recipiente
  assert.equal(podeColocarDentro(lista, 'botao', 'botao'), false)
  assert.equal(podeColocarDentro(lista, 'botao', 'titulo'), false)
  // cartão não entra nele mesmo nem num descendente
  assert.equal(podeColocarDentro(lista, 'cartao', 'colunas'), false)
  assert.equal(moverComponenteNaArvore(lista, 'cartao', 'colunas', 0), lista)
  // colunas (nível 2, com filhos = 2 níveis de altura) não cabe dentro de outro recipiente de nível 2
  const outro = [...lista, elemento('grade', 'grade', { filhos: [elemento('container', 'container')] })]
  assert.equal(podeColocarDentro(outro, 'cartao', 'container'), false, 'cartão com filhos passaria de 3 níveis')
  // tirar de dentro: texto-a vai para a seção, depois do cartão
  const fora = moverComponenteNaArvore(lista, 'texto-a', null, 1)
  assert.deepEqual(fora.map((item) => item.id), ['cartao', 'texto-a', 'botao'])
})

test('duplicar gera ids novos no elemento e em todos os filhos', () => {
  const lista = montarLista()
  const copia = copiaDoComponenteComIdsNovos(lista[0])
  const idsOriginais = new Set(todosOsComponentes(lista).map((item) => item.id))
  const idsDaCopia = todosOsComponentes([copia]).map((item) => item.id)
  assert.equal(idsDaCopia.length, 5)
  assert.equal(new Set(idsDaCopia).size, 5)
  for (const id of idsDaCopia) assert.equal(idsOriginais.has(id), false, `${id} repete um id do original`)
  assert.equal(copia.filhos[1].filhos[0].titulo, 'texto-a', 'o conteúdo é copiado')
})

test('todosOsComponentes segue a ordem da página e pula exemplos (com o que há dentro) quando pedido', () => {
  const lista = [
    elemento('a', 'container', { filhos: [elemento('a1'), elemento('a2', 'cartao', { exemplo: true, filhos: [elemento('a2x')] })] }),
    elemento('b'),
  ]
  assert.deepEqual(todosOsComponentes(lista).map((item) => item.id), ['a', 'a1', 'a2', 'a2x', 'b'])
  assert.deepEqual(todosOsComponentes(lista, false).map((item) => item.id), ['a', 'a1', 'b'])
})

// ---------- limites no servidor ----------

const repositorio = new RepositorioPlataformaEmMemoria()
let app
let token

before(async () => {
  app = await buildApp({
    // Este teste não trata de planos: publicar fica livre.
    publicacaoSemAssinatura: true,
    repositorioPlataforma: repositorio,
    autenticacao: { enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) }, gerarCodigo: () => '123456' },
  })
  await app.ready()
  const dados = { nome: 'Conta Aninhada', email: 'aninhada@teste.local', password: 'senha-segura-aninhada' }
  const pedido = await app.inject({ method: 'POST', url: '/api/v1/auth/register', remoteAddress: '198.51.100.77', payload: dados })
  assert.equal(pedido.statusCode, 202)
  const confirmacao = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email: dados.email, codigo: '123456' } })
  assert.equal(confirmacao.statusCode, 200, confirmacao.body)
  token = confirmacao.json().accessToken
})

after(async () => app.close())

async function salvarComSecoes(secoes) {
  const inicial = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: { authorization: `Bearer ${token}` } })
  const website = structuredClone(inicial.json().conteudo.website)
  website.paginas[0].secoes = secoes
  return app.inject({
    method: 'PUT',
    url: '/api/v1/me/sites/rascunho',
    headers: { authorization: `Bearer ${token}` },
    payload: { revisaoEsperada: inicial.json().revisao, conteudo: { ...inicial.json().conteudo, website }, publicado: false },
  })
}
const secao = (componentes, id = 'secao') => ({ id, titulo: 'Seção', visivel: true, componentes })
// cadeia de recipientes com `niveis` elementos aninhados (o último é um texto)
const cadeia = (niveis) => {
  let atual = elemento('n-folha', 'texto')
  for (let nivel = niveis - 1; nivel >= 1; nivel -= 1) atual = elemento(`n-${nivel}`, 'container', { filhos: [atual] })
  return atual
}

test('PUT sem filhos continua funcionando como antes', async () => {
  const resposta = await salvarComSecoes([secao([elemento('titulo', 'titulo'), elemento('cartao', 'cartao')])])
  assert.equal(resposta.statusCode, 200, resposta.body)
})

test('PUT com 3 níveis de elementos é aceito e os filhos voltam na leitura', async () => {
  const resposta = await salvarComSecoes([secao([cadeia(3)])])
  assert.equal(resposta.statusCode, 200, resposta.body)
  const lido = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: { authorization: `Bearer ${token}` } })
  const topo = lido.json().conteudo.website.paginas[0].secoes[0].componentes[0]
  assert.equal(topo.filhos[0].filhos[0].id, 'n-folha')
})

test('PUT com 4 níveis devolve 400 com mensagem clara', async () => {
  const resposta = await salvarComSecoes([secao([cadeia(4)])])
  assert.equal(resposta.statusCode, 400, resposta.body)
  assert.match(resposta.json().message, /aninhados demais.*3 níveis/)
})

test('PUT com filhos em elemento que não é recipiente devolve 400', async () => {
  const resposta = await salvarComSecoes([secao([elemento('texto', 'texto', { filhos: [elemento('x')] })])])
  assert.equal(resposta.statusCode, 400, resposta.body)
  assert.match(resposta.json().message, /não aceita elementos dentro/)
})

test('PUT com mais de 50 filhos ou mais de 300 elementos na página devolve 400', async () => {
  const muitosFilhos = Array.from({ length: 51 }, (_, i) => elemento(`f-${i}`))
  const resposta50 = await salvarComSecoes([secao([elemento('c', 'container', { filhos: muitosFilhos })])])
  assert.equal(resposta50.statusCode, 400, resposta50.body)

  const cem = (prefixo) => Array.from({ length: 100 }, (_, i) => elemento(`${prefixo}-${i}`))
  const resposta300 = await salvarComSecoes([secao(cem('a'), 's1'), secao(cem('b'), 's2'), secao(cem('c'), 's3'), secao([elemento('extra')], 's4')])
  assert.equal(resposta300.statusCode, 400, resposta300.body)
  assert.match(resposta300.json().message, /300 elementos/)
})
