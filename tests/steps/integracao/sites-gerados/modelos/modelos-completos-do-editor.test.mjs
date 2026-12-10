import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin-modelos@teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-modelos'
process.env.JWT_SECRET = 'segredo-dos-modelos-com-mais-de-trinta-e-dois-caracteres'

const { APRESENTACOES_DA_SECAO, ESTRUTURAS_DO_SITE } = await import('../../../../../frontend/sites-gerados/documento-do-site/opcoes-de-design.ts')
const { TIPOS_DE_COMPONENTE, todosOsComponentes } = await import('../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts')
const { criarSitePortfolioProfissional } = await import('../../../../../frontend/sites-gerados/modelos/modelo-portfolio-profissional.ts')
const { criarSiteG3Institucional } = await import('../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional.ts')
const { criarSiteMvpAcai } = await import('../../../../../frontend/sites-gerados/modelos/modelo-mvp-acai.ts')

const modelos = [
  ['Portfólio profissional', criarSitePortfolioProfissional()],
  ['G3 Institucional', criarSiteG3Institucional()],
  ['Açaí da Thaís', criarSiteMvpAcai('555194053059')],
]

test('os três sites completos usam somente estruturas disponíveis em Aparência', () => {
  const estruturas = new Set(ESTRUTURAS_DO_SITE.map((item) => item.valor))
  const apresentacoes = new Set(APRESENTACOES_DA_SECAO.map((item) => item.valor))

  for (const [nome, site] of modelos) {
    assert.ok(estruturas.has(site.aparencia.estruturaDoSite ?? 'padrao'), `${nome}: estrutura não aparece no painel`)
    for (const pagina of site.paginas) {
      for (const secao of pagina.secoes) {
        assert.ok(apresentacoes.has(secao.estilo?.apresentacao ?? 'comum'), `${nome}: acabamento ${secao.estilo?.apresentacao} não aparece no painel`)
        for (const componente of todosOsComponentes(secao.componentes)) {
          assert.ok(TIPOS_DE_COMPONENTE.includes(componente.tipo), `${nome}: elemento ${componente.tipo} não existe na biblioteca`)
        }
      }
    }
  }
})

test('Conteúdo não oferece sites completos prontos: o design de outra pessoa não fica à mão de qualquer conta', () => {
  const painel = readFileSync(new URL('../../../../../frontend/plataforma/editor/paineis/PainelDeConteudo.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(painel, /Modelos completos/)
  assert.doesNotMatch(painel, /criarSiteMvpAcai|criarSiteG3Institucional|criarSiteBarbeariaDemo|criarSitePortfolioProfissional/)
})

test('o portfólio completo não depende dos ids das seções para receber acabamento', () => {
  const site = criarSitePortfolioProfissional()
  site.paginas[0].secoes.forEach((secao, indice) => { secao.id = `id-arbitrario-${indice}` })
  assert.deepEqual(site.paginas[0].secoes.map((secao) => secao.estilo?.apresentacao), [
    'abertura-de-portfolio',
    'comum',
    'grade-de-competencias',
    'lista-de-projetos',
    'trajetoria-profissional',
    'contato-de-portfolio',
  ])
})

test('o modelo Açaí nasce com o cardápio MVP e o número do site publicado da Thaís', () => {
  const site = criarSiteMvpAcai('555194053059')
  const componentes = site.paginas[0].secoes.flatMap((secao) => secao.componentes)
  const cardapio = componentes.find((componente) => componente.tipo === 'cardapio')
  const whatsapp = componentes.find((componente) => componente.tipo === 'whatsapp')
  assert.ok(cardapio, 'o modelo precisa trazer o cardápio')
  assert.ok(whatsapp, 'o modelo precisa trazer o pedido por WhatsApp')
  assert.equal(whatsapp.whatsapp.numero, '555194053059')
  assert.equal(cardapio.cardapio.produtos.length, 10)
  assert.ok(cardapio.cardapio.produtos.some((produto) => produto.nome === 'Combo'), 'combos do cardápio real')
  assert.ok(cardapio.cardapio.complementos.some((complemento) => complemento.nome === 'Nutella Original®'))
})

test('a API aceita e devolve os três documentos completos sem remover estrutura', async () => {
  const { buildApp } = await import('../../../../../backend/compartilhado/aplicacao.ts')
  const { RepositorioPlataformaEmMemoria } = await import('../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
  const app = await buildApp({
    publicacaoSemAssinatura: true,
    repositorioPlataforma: new RepositorioPlataformaEmMemoria(),
    autenticacao: { enviadorEmail: { estaConfigurado: () => true, enviar: async () => ({}) }, gerarCodigo: () => '123456' },
  })
  await app.ready()
  try {
    const email = 'modelos-completos@teste.local'
    const cadastro = await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { nome: 'Conta Modelos', email, password: 'senha-segura-modelos' } })
    assert.equal(cadastro.statusCode, 202, cadastro.body)
    const confirmacao = await app.inject({ method: 'POST', url: '/api/v1/auth/register/verify', payload: { email, codigo: '123456' } })
    assert.equal(confirmacao.statusCode, 200, confirmacao.body)
    const authorization = `Bearer ${confirmacao.json().accessToken}`

    for (const [nome, website] of modelos) {
      const atual = await app.inject({ method: 'GET', url: '/api/v1/me/sites/rascunho', headers: { authorization } })
      const resposta = await app.inject({
        method: 'PUT',
        url: '/api/v1/me/sites/rascunho',
        headers: { authorization },
        payload: { revisaoEsperada: atual.json().revisao, conteudo: { ...atual.json().conteudo, website }, publicado: false },
      })
      assert.equal(resposta.statusCode, 200, `${nome}: ${resposta.body}`)
      assert.equal(resposta.json().conteudo.website.aparencia.estruturaDoSite, website.aparencia.estruturaDoSite)
    }
  } finally {
    await app.close()
  }
})
