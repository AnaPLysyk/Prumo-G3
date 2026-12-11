// Sensibilidade do inventário de testes (T-006).
//
// Regra da casa: um auditor que não falha quando o defeito volta é decoração. Cada teste abaixo injeta
// a fonte sintética com o defeito e exige que a classe de falha dispare; os pares "não dispara quando é
// legítimo" seguram os falsos positivos que já apareceram na medição real (base de concatenação, rota de
// página, piloto condicional e 404 esperado).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  auditarFonte, compararComBaseline, contarCasos, contarMarcadores, criarContexto, classificar, mapaDeRotas, montarInventario, normalizar, regioesDeTexto,
} from '../../../../../../backend/compartilhado/validacao/auditoria-de-testes.ts'

// Swagger mínimo: caminho -> métodos. `mapaDeRotas` é o único ponto que lê o Swagger real.
const rotas = (...pares) => mapaDeRotas({
  paths: Object.fromEntries(pares.map(([c, ms]) => [c, Object.fromEntries(ms.map((m) => [m, {}]))])),
})

const exemplo = rotas(
  ['/api/v1/auth/login', ['post']],
  ['/api/v1/me/sites', ['get', 'post']],
  ['/api/v1/me/sites/{endereco}', ['get', 'put', 'delete']],
  ['/api/v1/me/sites/rascunho', ['get', 'put']],
  ['/api/v1/sites/{endereco}', ['get']],
  ['/api/v1/admin/comercial/pix', ['get', 'put']],
)

const ctx = criarContexto(exemplo)
const umaFonte = (nome, fonte) => montarInventario([[nome, fonte]], exemplo)

test('mapaDeRotas lê os métodos de verdade (objeto de operação não tem .length)', () => {
  const m = mapaDeRotas({ paths: { '/x': { get: {}, post: {} }, '/y': { get: {}, parameters: [] } } })
  assert.deepEqual([...m.get('/x')], ['get', 'post'])
  assert.deepEqual([...m.get('/y')], ['get'], 'parâmetros de caminho não são método HTTP')

  // A mutação que este arquivo existe para impedir: testar `itens[m]?.length` deixava tudo vazio e o
  // inventário devolvia "0 escritas sem teste" verde.
  const vazio = mapaDeRotas({ paths: { '/x': { get: { length: 0 } } } })
  assert.equal([...vazio.get('/x')].length, 1, 'operação com length 0 ainda é uma operação registrada')
})

test('contexto deriva os espaços de nome do Swagger, não de lista manual', () => {
  assert.ok(ctx.nomes.has('me') && ctx.nomes.has('auth'))
  assert.equal(ctx.nomes.has('editor'), false, 'página do front não é espaço da API')
  const r = auditarFonte('tests/e2e/pagina.spec.ts', `test('t', async ({ page }) => {
  await page.goto('/editor/portfolio')
  const resposta = await api(page, token, 'POST', '/auth/login')
  assert.equal(resposta.status(), 201)
})`, ctx)
  assert.deepEqual(r.citacoesFora, [], '/editor/portfolio é caminho de página')
  assert.deepEqual(r.rotas, ['/api/v1/auth/login'])
  assert.deepEqual(r.status, ['201'])
  assert.equal(r.escreve, true)
  assert.equal(r.natureza, 'playwright')
})

test('rota que o Swagger não registra mais é falha dura', () => {
  const fonte = `test('agenda', async () => {
  const r = await app.inject({ method: 'POST', url: '/api/v1/agenda/s1/reservas' })
  assert.equal(r.statusCode, 201)
})`
  const inv = umaFonte('tests/unitario/api-agenda.test.mjs', fonte)
  assert.deepEqual(inv.citacoesQuebradas, ['tests/unitario/api-agenda.test.mjs: /api/v1/agenda/s1/reservas'])
  assert.equal(inv.saida.problemas.citacoesQuebradas, 1)
  assert.equal(inv.falhas.length, 1, 'sem esta falha o auditor não teria visto o defeito do T-004')
})

test('rota morta de propósito (404 esperado) não é defeito, e fica contada', () => {
  const fonte = `test('rota removida responde 404', async () => {
  const r = await app.inject({ method: 'GET', url: '/api/v1/agenda/s1/reservas' })
  assert.equal(r.statusCode, 404)
})`
  const inv = umaFonte('tests/unitario/enderecos.test.mjs', fonte)
  assert.equal(inv.falhas.length, 0, 'aspirar a ausência é asserção de produto, não rota quebrada')
  assert.equal(inv.medido.citacoesEsperandoAusencia, 1)
})

test('rota de piloto só é aceita com o marcador de montagem no mesmo arquivo', () => {
  const chamada = `test('gestão', async () => {
  const r = await app.inject({ method: 'GET', url: '/api/v1/agenda/s1/gestao' })
  assert.equal(r.statusCode, 200)
})`
  assert.equal(umaFonte('tests/unitario/gestao-agenda.test.mjs', chamada).falhas.length, 1, 'sem montar o piloto a rota não existe')

  const montado = `import { registrarAgenda } from '../../../../../../backend/sites-gerados/agendamento/controlador.ts'
const app = Fastify()
await registrarAgenda(app, {})
` + chamada
  const inv = umaFonte('tests/unitario/gestao-agenda.test.mjs', montado)
  assert.equal(inv.falhas.length, 0)
  assert.deepEqual(inv.registros[0].condicionais, ['/api/v1/agenda/ (piloto)'])
})

test('base de concatenação e caminho de página não são rotas quebradas', () => {
  const fonte = `test('painel', async () => {
  await page.goto('/editor/portfolio')
  const api = (c, m) => request(m, \`/api/v1\${c}\`)
  const lista = await api('/me/sites', 'GET')
  const publico = await request.get('/api/v1/sites/' + encodeURIComponent(ender))
  assert.ok(lista)
})`
  const inv = umaFonte('tests/e2e/pagina.spec.ts', fonte)
  assert.deepEqual(inv.registros[0].citacoesFora, [])
  assert.deepEqual(inv.citacoesQuebradas, [], 'o auditor real chamou isso de defeito antes das correções')
  assert.ok(inv.registros[0].rotas.includes('/api/v1/me/sites'))
})

test('rota estática vence a paramétrica (senão a cobertura parece maior do que é)', () => {
  // `{endereco}` inserido ANTES: um resolver que devolve o primeiro match creditaria a citação a ele.
  const ambiguo = mapaDeRotas({ paths: { '/api/v1/me/sites/{endereco}': { get: {} }, '/api/v1/me/sites/rascunho': { get: {} } } })
  const inv = montarInventario([['tests/unitario/x.test.mjs', `test('r', async () => { const r = await app.inject({ url: '/api/v1/me/sites/rascunho' }); assert.ok(r) })`]], ambiguo)
  assert.deepEqual(inv.registros[0].rotas, ['/api/v1/me/sites/rascunho'])
  assert.equal(inv.operacoesSemTeste.includes('GET /api/v1/me/sites/rascunho'), false)
  assert.ok(inv.operacoesSemTeste.includes('GET /api/v1/me/sites/{endereco}'))
})

test('casos contam declarações e não ciclos de vida', () => {
  const fonte = `test.describe('x', () => {
  test.beforeEach(async () => {})
  test.afterEach(async () => {})
  test.step('passo', async () => {})
  test('um', async () => {})
  test.skip('dois', async () => {})
  test.only('tres', async () => {})
  it('quatro', async () => {})
})`
  assert.equal(contarCasos(fonte), 4, 'describe/beforeEach/afterEach/step não são casos; skip e only são')
})

test('caso sem asserção é falha dura', () => {
  const inv = umaFonte('tests/unitario/morno.test.mjs', `test('nada afirma', async () => {
  await app.inject({ method: 'GET', url: '/api/v1/me/sites' })
})`)
  assert.deepEqual(inv.semAssercao, ['tests/unitario/morno.test.mjs'])
  assert.equal(inv.falhas.length, 1)
})

test('.only na suíte é falha dura e skip é lacuna medida', () => {
  const comOnly = umaFonte('tests/e2e/algo.spec.ts', `test.only('isolado', async () => { assert.ok(1) })`)
  assert.equal(comOnly.falhas.length, 1)
  assert.deepEqual(comOnly.withOnly, ['tests/e2e/algo.spec.ts (1)'])

  const comSkip = umaFonte('tests/e2e/outro.spec.ts', `test.skip('pulado', async () => { assert.ok(1) })`)
  assert.equal(comSkip.falhas.length, 0, 'skip existe e é informado; .only reduz a suíte em silêncio')
  assert.deepEqual(comSkip.withSkip, ['tests/e2e/outro.spec.ts (1)'])
})

test('escrita sem teste e escrita sem reconsulta saem como lacunas separadas', () => {
  const soLe = `test('lê', async () => {
  const r = await app.inject({ method: 'GET', url: '/api/v1/me/sites' })
  assert.equal(r.statusCode, 200)
})`
  const invSoLe = umaFonte('tests/unitario/leitura.test.mjs', soLe)
  assert.ok(invSoLe.escritasSemTeste.includes('POST /api/v1/me/sites'), 'ninguém chama o POST declarado no Swagger')

  const escreveNaoRele = `test('escreve', async () => {
  const r = await app.inject({ method: 'POST', url: '/api/v1/me/sites' })
  assert.equal(r.statusCode, 201)
})`
  const invEscreve = umaFonte('tests/unitario/escrita.test.mjs', escreveNaoRele)
  assert.ok(invEscreve.escritaSemReconsulta.includes('tests/unitario/escrita.test.mjs'), '201 sem reler não prova persistência')
  assert.equal(invEscreve.escritasSemTeste.includes('POST /api/v1/me/sites'), false, 'a rota tem chamada de escrita')

  const escreveRele = escreveNaoRele + `
test('rele', async () => { assert.ok(await app.inject({ method: 'GET', url: '/api/v1/me/sites' })) })`
  assert.deepEqual(umaFonte('tests/unitario/escrita.test.mjs', escreveRele).escritaSemReconsulta, [])
})

test('método posicional do Playwright conta como método chamado', () => {
  const fonte = `test('pix', async ({ page }) => {
  const antes = await api(page, token, 'GET', '/admin/comercial/pix')
  const depois = await api(page, token, 'PUT', '/admin/comercial/pix')
  expect(depois.status()).toBe(200)
})`
  const inv = umaFonte('tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts', fonte)
  assert.deepEqual(inv.registros[0].metodos, ['GET', 'PUT'])
  assert.equal(inv.registros[0].reconsulta, true)
  assert.equal(inv.escritasSemTeste.includes('PUT /api/v1/admin/comercial/pix'), false)
})

// ── O que a T-015 corrigiu no medidor, com o par que segura o falso positivo ──
// A regra antiga contava QUALQUER literal de método no arquivo e chamava de escrita. Isso inflava a
// fila de "escreve e não relê" com arquivos que não escrevem nada (sonda de validador, asserção sobre o
// fonte do front) e escondia os GET que realmente relêem (`app.inject({url})` sem `method`). Cada teste
// abaixo prende um desses dois erros: o primeiro mostra que o GET nu conta, os outros que literal em
// regex, comentário e rota inventada não são chamada de API.

test('inject sem method é GET de verdade e conta como reconsulta', () => {
  const reLeu = `test('gestao', async () => {
  await app.inject({ method: 'PUT', url: '/api/v1/admin/comercial/pix', payload: { chave: 'x' } })
  const depois = await app.inject({ url: '/api/v1/admin/comercial/pix', headers: g })
  assert.equal(depois.statusCode, 200)
})`
  const r = auditarFonte('tests/unitario/pix.test.mjs', reLeu, ctx)
  assert.equal(r.getImplicito, 1)
  assert.equal(r.reconsulta, true, 'reler com inject nu é reler: a lacuna não pode continuar aberta')

  // Par: tirado o inject sem method, o mesmo arquivo volta a ser escrita sem reconsulta. O GET não pode
  // aparecer sem que alguém o escreva.
  const soEscreve = reLeu.split('\n').filter((l) => !l.includes('depois')).join('\n')
  const p = auditarFonte('tests/unitario/pix.test.mjs', soEscreve, ctx)
  assert.equal(p.getImplicito, 0)
  assert.equal(p.escreve, true)
  assert.equal(p.reconsulta, false)
})

test('método dentro de regex ou comentário não é chamada HTTP', () => {
  const assercaoSobreFonte = `test('fonte do front', async () => {
  assert.match(gerenciadorIa, /method: 'PUT'/)
  // antes isto era method: 'POST'
  assert.ok(gerenciadorIa)
})`
  const r = auditarFonte('tests/unitario/editor-auth.test.mjs', assercaoSobreFonte, ctx)
  assert.deepEqual(r.metodos, [], 'literal dentro de regex e comentário não chama nada')
  assert.equal(r.escreve, false)

  // Par: o MESMO token como argumento de chamada conta (é a forma dominante do Playwright daqui).
  const chamada = `test('pix', async ({ page }) => {
  const depois = await api(page, token, 'PUT', '/api/v1/admin/comercial/pix')
  expect(depois.status()).toBe(200)
})`
  assert.ok(auditarFonte('tests/steps/e2e/frontend/plataforma/assinaturas/comercial-g3.spec.ts', chamada, ctx).escreve, 'PUT chamado de verdade é escrita')
})

test('escrita em rota que o próprio arquivo registra não é escrita no sistema', () => {
  const sonda = `test('validador', async () => {
  app.post('/validar', { schema: {} }, async req => req.body)
  const r = await app.inject({ method: 'POST', url: '/validar', payload: { a: 1 } })
  assert.equal(r.statusCode, 200)
})`
  const r = auditarFonte('tests/unitario/contrato-particulas.test.mjs', sonda, ctx)
  assert.equal(r.escreve, false, 'POST para rota inventada dentro do teste não grava estado a reler')
  assert.equal(r.reconsulta, false)

  // Par: a mesma chamada numa rota da API volta a contar, e sem reler continua sendo lacuna.
  const real = sonda.replace(/'\/validar'/g, "'/api/v1/me/sites'")
  const inv = umaFonte('tests/unitario/escrita-real.test.mjs', real)
  assert.equal(inv.registros[0].escreve, true)
  assert.deepEqual(inv.escritaSemReconsulta, ['tests/unitario/escrita-real.test.mjs'])
})

test('duplicidade aparece quando a mesma rota é citada por muitos arquivos', () => {
  const fonte = `test('t', async () => { assert.ok(await app.inject({ method: 'GET', url: '/api/v1/me/sites' })) })`
  const inv = montarInventario(
    Array.from({ length: 4 }, (_, i) => [`tests/unitario/repetido${i}.test.mjs`, fonte]),
    exemplo,
  )
  assert.deepEqual(inv.duplicidade, ['/api/v1/me/sites em 4 arquivos'])
  assert.equal(inv.lacunas.escritasSemTeste > 0, true, 'cobrir 3x a mesma rota não cobre as outras')
})

test('classificar distingue a natureza sem consultar lista manual', () => {
  assert.equal(classificar('tests/config/servidor-teste.ts', ''), 'apoio')
  assert.equal(classificar('tests/reproducao/sonda.mjs', ''), 'sonda')
  assert.equal(classificar('tests/steps/carga/sites-gerados/publicacao/leitura-publica.mjs', ''), 'carga')
  assert.equal(classificar('tests/e2e/painel.spec.ts', ''), 'playwright')
  assert.equal(classificar('tests/steps/e2e/backend/compartilhado/banco/migrations-postgres-ci.mjs', ''), 'postgres-ci')
  assert.equal(classificar('tests/steps/e2e/backend/sites-gerados/agendamento/agenda-piloto-local.mjs', ''), 'piloto-local')
  assert.equal(classificar('tests/e2e/neon-piloto.mjs', ''), 'piloto-neon')
  assert.equal(classificar('tests/unitario/a.test.mjs', "const app = await buildApp()\nawait app.inject({})"), 'unit-http')
  assert.equal(classificar('tests/unitario/b.test.mjs', 'assert.ok(1)'), 'unit-unidade')
})

test('normalizar unifica query, âncora, barra final e buracos de template', () => {
  assert.equal(normalizar('/api/v1/me/sites/rascunho?endereco=x'), '/api/v1/me/sites/rascunho')
  assert.equal(normalizar('/api/v1/sites/{endereco}/'), '/api/v1/sites/§')
  assert.equal(normalizar('/api/v1${caminho}'), '/api/v1§')
})

test('compararComBaseline aponta o campo divergente em vez de dizer só "mudou"', () => {
  const inv = umaFonte('tests/unitario/a.test.mjs', `test('t', async () => { assert.ok(1) })`)
  const atual = inv.saida
  assert.deepEqual(compararComBaseline(JSON.parse(JSON.stringify(atual)), atual), [])

  const anterior = JSON.parse(JSON.stringify(atual))
  anterior.medido.casos = 99
  anterior.lacunas.escritasSemTeste = 7
  anterior.hashes['tests/unitario/extra.test.mjs'] = 'ffffffffffffffff'
  const linhas = compararComBaseline(anterior, atual)
  assert.ok(linhas.some((l) => l.includes('medido.casos: 99 ->')), linhas.join('\n'))
  assert.ok(linhas.some((l) => l.includes('lacunas.escritasSemTeste: 7 ->')), linhas.join('\n'))
  assert.ok(linhas.some((l) => l.includes('hashes.tests/unitario/extra.test.mjs')), linhas.join('\n'))
})

test('isenção de fixture só protege quem importa o próprio auditor', () => {
  const isca = `test('isca', async () => {
  const r = await app.inject({ method: 'GET', url: '/api/v1/rota-que-ninguem-registra' })
  assert.equal(r.statusCode, 200)
})`
  assert.equal(umaFonte('tests/unitario/especifico.test.mjs', isca).falhas.length, 1, 'spec normal não tem isenção')

  const comImport = `import { auditarFonte } from '../../../../../../backend/compartilhado/validacao/auditoria-de-testes.ts'\n${isca}`
  const inv = umaFonte('tests/unitario/auditor-do-auditor.test.mjs', comImport)
  assert.equal(inv.falhas.length, 0, 'teste do auditor carrega iscas de propósito')
  assert.equal(inv.medido.arquivosFixtureDoAuditor, 1, 'a isenção é contada, não invisível')
})

const CR = '`' // crase literal: permite escrever iscas sem fechar o template deste arquivo

test('regioesDeTexto separa código de comentário, string e isca em template', () => {
  const fonte = [
    "const nota = 'test.only(\"em string\")'",
    '// test.only("em comentário")',
    'const isca = ' + CR + 'test.only("em template")' + CR,
    'const re = /["\'`]/g',
    "test.only('em código', async () => {})",
  ].join('\n')
  const m = contarMarcadores(fonte, /\b(?:test|it|describe)\.only\s*\(/g)
  assert.equal(m.reais, 1, 'só o .only escrito em código é defeito')
  assert.equal(m.emTexto, 3, 'string, comentário e parte literal de template não executam')
  // A linha com /["'`]/ é o teste real: se o scanner a lesse como string, o .only seguinte viraria texto
  // e o gate fecharia verde sobre um `.only` legítimo.
  assert.ok(regioesDeTexto('const x = 1 // test.only()').length === 1, 'comentário aparece como região de texto')
})

test('a isenção é da região de texto, não do arquivo do auditor', () => {
  const importar = "import { auditarFonte } from '../../../../../../backend/compartilhado/validacao/auditoria-de-testes.ts'\n"
  const iscaEmTemplate = 'const sintetica = ' + CR +
    'test.only("isca", async () => { await app.inject({ url: "/api/v1/rota-que-ninguem-registra" }) })' + CR + '\n'

  const inv = umaFonte('tests/unitario/auditor-do-auditor.test.mjs', importar + iscaEmTemplate)
  assert.equal(inv.registros[0].fixture, true, 'o import em código é o que torna o arquivo fixture')
  assert.equal(inv.falhas.length, 0, 'isca presa em template não é defeito')
  assert.equal(inv.registros[0].only, 0)
  assert.equal(inv.registros[0].onlyEmTexto, 1, 'a isenção fica registrada no baseline, não escondida')

  const comOnlyReal = umaFonte(
    'tests/unitario/auditor-do-auditor.test.mjs',
    importar + iscaEmTemplate + "test.only('escondido', async () => { assert.ok(1) })\n",
  )
  assert.equal(comOnlyReal.falhas.length, 1, 'arquivo do auditor não tem licença para um .only de verdade')
  assert.deepEqual(comOnlyReal.withOnly, ['tests/unitario/auditor-do-auditor.test.mjs (1)'])

  const importEmTemplate = 'const nota = ' + CR + "import { auditarFonte } from 'x/auditoria-de-testes.ts'" + CR + '\n'
  const citacaoFora = "test('rota morta', async () => { await app.inject({ url: '/api/v1/rota-que-ninguem-registra' }); assert.ok(1) })\n"
  const naoEFixture = umaFonte('tests/unitario/qualquer.test.mjs', importEmTemplate + citacaoFora)
  assert.equal(naoEFixture.registros[0].fixture, false, 'citar o import dentro de um template não compra isenção')
  assert.equal(naoEFixture.falhas.length, 1)
})

test('baseline commitado tem corpo: contagens positivas e nenhum problema aberto', () => {
  const baseline = JSON.parse(readFileSync(fileURLToPath(new URL('../../../../../../docs/gerados/inventario-testes.json', import.meta.url)), 'utf8'))
  assert.ok(baseline.medido.arquivos >= 150, `esperava a suíte inteira, medido=${baseline.medido.arquivos}`)
  assert.ok(baseline.medido.casos > 0 && baseline.medido.assercoes > 0)
  assert.ok(baseline.medido.operacoesRegistradas > 0, 'operações zeradas = o bug do .length de volta')
  assert.ok(baseline.medido.rotasCitadas >= 80, `cobertura medida caiu: ${baseline.medido.rotasCitadas} rotas citadas`)
  assert.deepEqual(Object.entries(baseline.problemas).filter(([, n]) => n > 0), [], 'baseline não pode ser fotografia de defeito aberto')
  assert.ok(baseline.medido.arquivosFixtureDoAuditor >= 1, 'este arquivo tem que aparecer como fixture do auditor')
  assert.ok(baseline.medido.onlyPresoEmTexto >= 1, 'as iscas de .only do próprio auditor têm que aparecer contadas')
  assert.equal(Object.keys(baseline.hashes).length, baseline.medido.arquivos)
  assert.equal(new Set(baseline.detalhes.arquivos.map((a) => a.arquivo)).size, baseline.medido.arquivos, 'arquivo duplicado no inventário')
  for (const a of baseline.detalhes.arquivos) {
    assert.ok(a.casos >= 0 && a.assercoes >= 0, a.arquivo)
    assert.equal(baseline.hashes[a.arquivo]?.length, 16, `${a.arquivo}: hash de 16 caracteres ausente`)
    for (const rota of a.rotas) assert.ok(rota.startsWith('/api/v1/') || rota.startsWith('/p/') || rota.startsWith('/{endereco}/'), `${a.arquivo}: ${rota} não é rota do Swagger`)
  }
})

// ── Sensibilidade das formas de citar rota (T-018) ──────────────────────────────────────────────
// Cada forma abaixo recebe uma rota que NÃO existe no Swagger, introduzida de propósito, e uma que existe.
// O auditor tem de acusar a primeira e deixar a segunda passar; citação que ele não sabe resolver
// (concatenação com variável, regex com grupo) vira inconclusiva, nunca "inexistente".
const comAssercao = (corpo) => `test('x', async () => {\n${corpo}\n  assert.ok(true)\n})`
const quebradas = (corpo) => umaFonte('tests/e2e/fixture-sensibilidade.spec.ts', comAssercao(corpo)).citacoesQuebradas

test('literal com rota inexistente é acusado; rota real passa', () => {
  assert.equal(quebradas(`  await api.get('/api/v1/rota-inventada/lista')`).length, 1)
  assert.equal(quebradas(`  await api.get('/api/v1/me/sites')`).length, 0)
})

test('template string com buraco: rota inexistente é acusada, real passa', () => {
  assert.equal(quebradas('  await api.get(`/api/v1/rota-inventada/${id}`)').length, 1)
  assert.equal(quebradas('  await api.get(`/api/v1/me/sites/${endereco}`)').length, 0)
})

test('concatenação de literais é juntada antes de checar', () => {
  assert.equal(quebradas(`  await api.get('/api/v1/rota-' + 'inventada/lista')`).length, 1)
  assert.equal(quebradas(`  await api.get('/api/v1/me/' + 'sites')`).length, 0)
})

test('regex de interceptação Playwright: rota inexistente é acusada, real passa', () => {
  assert.equal(quebradas(String.raw`  await page.route(/\/api\/v1\/rota-inventada\/lista$/, (r) => r.fulfill({ json: [] }))`).length, 1)
  assert.equal(quebradas(String.raw`  await page.route(/\/api\/v1\/me\/sites$/, (r) => r.fulfill({ json: [] }))`).length, 0)
  assert.equal(quebradas(String.raw`  await page.route(/\/api\/v1\/me\/sites\/[^/]+$/, (r) => r.fallback())`).length, 0, 'segmento [^/]+ é parâmetro')
})

test('globo Playwright: rota inexistente é acusada, real passa', () => {
  assert.equal(quebradas(`  await page.route('**/api/v1/rota-inventada/**', (r) => r.abort())`).length, 1)
  assert.equal(quebradas(`  await page.route('**/api/v1/me/sites/**', (r) => r.abort())`).length, 0)
})

test('função compartilhada de HTTP: o literal passado como argumento é visto', () => {
  assert.equal(quebradas(`  await api(page, token, 'POST', '/api/v1/rota-inventada')`).length, 1)
  assert.equal(quebradas(`  await api(page, token, 'POST', '/auth/login')`).length, 0, 'sem /api/v1: o auditor completa o prefixo')
})

test('o que não dá para resolver é inconclusivo e não derruba a suíte', () => {
  const concatenadaComVariavel = umaFonte('tests/e2e/dinamico.spec.ts', comAssercao('  await api.get(`/api/v1/me/${a}-${b}/lista`)'))
  assert.equal(concatenadaComVariavel.falhas.length, 0)
  assert.equal(concatenadaComVariavel.medido.citacoesInconclusivas, 1)
  const regexComGrupo = umaFonte('tests/e2e/regex-aberta.spec.ts', comAssercao(String.raw`  await page.route(/\/api\/v1\/(a|b)\/lista/, (r) => r.fallback())`))
  assert.equal(regexComGrupo.falhas.length, 0)
  assert.equal(regexComGrupo.medido.citacoesInconclusivas, 1)
})

test('regex com query opcional (\?.*)?$ é traduzida, não vira inconclusiva', () => {
  const real = umaFonte('tests/e2e/query.spec.ts', comAssercao(String.raw`  await page.route(/\/api\/v1\/me\/sites\/rascunho(\?.*)?$/, (r) => r.fallback())`))
  assert.equal(real.medido.citacoesInconclusivas, 0)
  assert.equal(real.falhas.length, 0)
  const inventada = umaFonte('tests/e2e/query.spec.ts', comAssercao(String.raw`  await page.route(/\/api\/v1\/me\/rota-inventada(\?.*)?$/, (r) => r.fallback())`))
  assert.equal(inventada.falhas.length, 1)
})

test('rota citada só dentro de page.route é mock e não conta como cobertura do endpoint', () => {
  const soMock = umaFonte('tests/e2e/so-mock.spec.ts', comAssercao(String.raw`  await page.route(/\/api\/v1\/me\/sites$/, (r) => r.fulfill({ json: [] }))
  await page.route('**/api/v1/auth/login', (r) => r.fulfill({ json: {} }))`))
  assert.equal(soMock.saida.lacunas.rotasSoComMock, 2, 'as duas rotas só existem como mock')
  assert.equal(soMock.saida.detalhes.arquivos[0].rotas.length, 0, 'mock não entra em rotas chamadas')
  const comChamadaReal = montarInventario([
    ['tests/e2e/so-mock.spec.ts', comAssercao(String.raw`  await page.route(/\/api\/v1\/me\/sites$/, (r) => r.fulfill({ json: [] }))`)],
    ['tests/unitario/real.test.mjs', comAssercao(`  await app.inject({ method: 'GET', url: '/api/v1/me/sites' })`)],
  ], exemplo)
  assert.equal(comChamadaReal.saida.lacunas.rotasSoComMock, 0, 'outro arquivo chama a rota de verdade')
})
