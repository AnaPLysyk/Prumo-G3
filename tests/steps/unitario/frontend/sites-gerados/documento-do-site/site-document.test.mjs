import assert from 'node:assert/strict'
import { test } from 'node:test'
import { atualizarConteudoDoComponente, criarSite, obterSite } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'

test('site em branco começa sem seção e sem aparência do portfólio da Ana', () => {
  const site = criarSite()
  assert.equal(site.tipo, 'branco')
  assert.deepEqual(site.paginas[0].secoes, [])
  assert.equal(site.aparencia.tipoDeFundo, 'solido')
  assert.equal(site.aparencia.corDeFundo, '#ffffff')
})

test('editar um elemento de exemplo promove só o conteúdo alterado', () => {
  const componente = {
    id: 'catalogo-exemplo',
    tipo: 'catalogo',
    titulo: 'Produtos e preços',
    texto: '',
    link: '',
    midia: '',
    itens: [
      'Item de exemplo | R$ 20,00 | Descrição curta',
      'Outro item | R$ 28,00 | Troque pelos seus produtos',
    ],
    preco: '',
    exemplo: true,
  }

  const atualizado = atualizarConteudoDoComponente(componente, {
    titulo: 'Cardápio real',
    itens: [
      'Açaí da casa | R$ 32,00 | Frutas frescas',
      ...componente.itens,
    ],
  })

  assert.equal(atualizado.exemplo, false)
  assert.equal(atualizado.titulo, 'Cardápio real')
  assert.equal(atualizado.texto, '')
  assert.deepEqual(atualizado.itens.filter(Boolean), ['Açaí da casa | R$ 32,00 | Frutas frescas'])
})

test('editar uma célula de exemplo não publica as outras células fictícias da linha', () => {
  const componente = {
    id: 'produto-exemplo',
    tipo: 'produto',
    titulo: 'Produto demonstrativo',
    texto: '',
    link: '',
    midia: '',
    itens: ['Produto de exemplo | R$ 20,00 | Descrição de exemplo'],
    preco: '',
    exemplo: true,
  }

  const atualizado = atualizarConteudoDoComponente(componente, {
    itens: ['Açaí da casa | R$ 20,00 | Descrição de exemplo'],
  })

  assert.deepEqual(atualizado.itens.filter(Boolean), ['Açaí da casa'])
})

test('modelos sugerem composições próprias sem misturar campos profissionais', () => {
  const portfolio = criarSite('portfolio')
  const acai = criarSite('cardapio', 'acai')
  const produto = criarSite('produto')
  const pizzaria = criarSite('cardapio', 'pizzaria')
  const lojaDeModa = criarSite('loja', 'moda')
  const software = criarSite('software', 'saas')
  const secoesDeAcai = acai.paginas[0].secoes.map((secao) => secao.titulo)
  const componentesDeProduto = produto.paginas[0].secoes.flatMap((secao) => secao.componentes.map((item) => item.tipo))

  assert.notDeepEqual(secoesDeAcai, portfolio.paginas[0].secoes.map((secao) => secao.titulo))
  assert.ok(secoesDeAcai.includes('Tamanhos e adicionais'))
  assert.ok(componentesDeProduto.includes('preco'))
  assert.ok(!componentesDeProduto.includes('experiencia'))
  assert.equal(acai.aparencia.corDoBotao, '#512476')
  assert.equal(acai.aparencia.corDeDestaque, '#8b44b6')
  assert.notDeepEqual(
    pizzaria.paginas[0].secoes.map((secao) => secao.titulo),
    secoesDeAcai,
  )
  assert.notEqual(pizzaria.aparencia.corDeDestaque, acai.aparencia.corDeDestaque)
  assert.ok(lojaDeModa.paginas[0].secoes.some((secao) => secao.titulo === 'Guia de medidas'))
  assert.ok(software.paginas[0].secoes.some((secao) => secao.titulo === 'Planos'))
})

test('migração converte seções de texto e preserva o estado legado para recuperação', () => {
  const site = obterSite(undefined, {
    ana_portfolio_editor_v106: JSON.stringify({
      tipo: 'institucional',
      segmento: 'empresa',
      identity: { name: 'Organização exemplo' },
      customSections: [{ id: 'secao-legada', title: 'História', body: 'Conteúdo preservado.' }],
    }),
  })

  assert.equal(site.tipo, 'institucional')
  assert.equal(site.nome, 'Organização exemplo')
  const secaoMigrada = site.paginas[0].secoes.find((secao) => secao.id === 'secao-legada')
  assert.equal(secaoMigrada?.titulo, 'História')
  assert.equal(secaoMigrada?.componentes[0].texto, 'Conteúdo preservado.')
  assert.match(site.legacyBackup, /customSections/)
})

test('dinamismo: cada segmento sugere movimento próprio e sites antigos ficam parados', async () => {
  const { dinamismoSugerido, obterSite, criarSite } = await import('../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts')
  const acai = dinamismoSugerido('cardapio', 'acai')
  const software = dinamismoSugerido('software', 'saas')
  const portfolio = dinamismoSugerido('portfolio', 'tecnologia')
  const loja = dinamismoSugerido('loja', 'moda')
  assert.equal(acai.flutuacao, true)
  assert.equal(acai.animacaoDeEntrada, 'zoom')
  assert.equal(software.animacaoDeEntrada, 'deslizar')
  assert.equal(software.efeitoAoPassar, 'elevar')
  assert.equal(portfolio.animacaoDeEntrada, 'suave')
  assert.equal(loja.efeitoAoPassar, 'ampliar')
  assert.equal(criarSite('branco').aparencia.animacaoDeEntrada, 'nenhuma')
  assert.equal(criarSite('cardapio', 'acai').aparencia.flutuacao, true)

  // Documento salvo antes do dinamismo existir: nada novo se move.
  const novo = criarSite('cardapio', 'acai')
  const { animacaoDeEntrada, efeitoAoPassar, flutuacao, paralaxe, duracaoDaAnimacao, intensidadeDoMovimento, ...semDinamismo } = novo.aparencia
  const antigo = obterSite({ ...novo, aparencia: semDinamismo }, undefined)
  assert.equal(antigo.aparencia.animacaoDeEntrada, 'nenhuma')
  assert.equal(antigo.aparencia.flutuacao, false)
  assert.equal(antigo.aparencia.paralaxe, false)
  assert.equal(antigo.aparencia.efeitoAoPassar, 'elevar')
  assert.equal(antigo.aparencia.duracaoDaAnimacao, 600)
})

// ---------- opções de design ----------
import { PALETAS_SUGERIDAS, FONTES_DO_SITE, aplicarEstiloInicial, estilosDoTipo, aparenciaInicial, coresDaPaleta, surpreender } from '../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts'
import { ESTILOS_INICIAIS, PARES_DE_FONTE, paletaDeCor, luminancia } from '../../../../../../frontend/sites-gerados/documento-do-site/opcoes-de-design.ts'

test('catálogo de design: 27 estilos iniciais, 12+ pares de fonte e 24+ paletas', () => {
  const tipos = Object.keys(ESTILOS_INICIAIS)
  assert.equal(tipos.length, 9)
  const todos = tipos.flatMap((tipo) => ESTILOS_INICIAIS[tipo])
  assert.equal(todos.length, 27)
  assert.ok(PARES_DE_FONTE.length >= 12)
  assert.ok(PALETAS_SUGERIDAS.length >= 24)
  const chavesDeFonte = new Set(FONTES_DO_SITE.map((fonte) => fonte.chave))
  const chavesDePaleta = new Set(PALETAS_SUGERIDAS.map((paleta) => paleta.chave))
  for (const par of PARES_DE_FONTE) assert.ok(chavesDeFonte.has(par.titulos) && chavesDeFonte.has(par.texto), `par ${par.chave}`)
  for (const estilo of todos) assert.ok(chavesDePaleta.has(estilo.paleta), `paleta ${estilo.paleta}`)
  // Os três estilos de cada tipo são visualmente distintos (variações de bloco, não só cores).
  for (const tipo of tipos) {
    const assinaturas = new Set(ESTILOS_INICIAIS[tipo].map((e) => [e.composicao, e.varianteDoHero, e.varianteDoCabecalho, e.estiloDosCards, e.estiloDosBotoes, e.par, e.paleta].join('|')))
    assert.equal(assinaturas.size, 3, tipo)
  }
})

test('estilo escolhido manda em cores, fontes e variações; sem escolha só as variações entram', () => {
  const comEstilo = criarSite('cardapio', 'acai', 'Teste', 'rustico')
  assert.equal(comEstilo.aparencia.varianteDoHero, 'editorial')
  assert.equal(comEstilo.aparencia.fonteDosTitulos, 'slab')
  assert.equal(comEstilo.aparencia.tipoDeFundo, 'papel')
  const padrao = criarSite('cardapio', 'acai')
  assert.equal(padrao.aparencia.corDoBotao, '#512476')
  assert.equal(padrao.aparencia.varianteDoHero, estilosDoTipo('cardapio')[0].varianteDoHero)
})

test('site antigo não ganha variações novas ao ser aberto', () => {
  const antigo = criarSite('portfolio')
  const { varianteDoHero, varianteDoCabecalho, estiloDosCards, estiloDosBotoes, divisorDeSecao, varianteDoRodape, ...aparenciaSemVariacoes } = antigo.aparencia
  const reaberto = obterSite({ ...antigo, aparencia: aparenciaSemVariacoes }, undefined)
  for (const campo of ['varianteDoHero', 'varianteDoCabecalho', 'estiloDosCards', 'estiloDosBotoes', 'divisorDeSecao', 'varianteDoRodape', 'escalaDeTexto', 'pesoDosTitulos', 'corDoPadrao']) {
    assert.equal(reaberto.aparencia[campo], undefined, campo)
  }
})

test('paleta a partir de uma cor e "Surpreenda-me" geram cores válidas e coerentes', () => {
  for (const harmonia of ['analogas', 'complementar', 'triade', 'monocromatica']) {
    const paleta = paletaDeCor('#3868ec', harmonia)
    assert.equal(paleta.length, 5)
    for (const cor of paleta) assert.match(cor, /^#[0-9a-f]{6}$/)
    assert.ok(luminancia(paleta[3]) > luminancia(paleta[4]), 'fundo mais claro que o texto')
  }
  const sorteio = surpreender(() => 0.42)
  assert.ok(sorteio.varianteDoHero && sorteio.estiloDosBotoes && sorteio.fonteDosTitulos && sorteio.corDeFundo)
  assert.deepEqual(surpreender(() => 0.42), sorteio)
  // Paleta escura vira tema escuro: card mais claro que o fundo, texto claro.
  const escura = coresDaPaleta(PALETAS_SUGERIDAS.find((p) => p.chave === 'noturno').cores)
  assert.ok(luminancia(escura.corDoTexto) > luminancia(escura.corDeFundo))
  assert.ok(aparenciaInicial('branco').tipoDeFundo === 'solido')
})

// Sites antigos do G3 e do Açaí não têm os campos de acabamento: o padrão por identificador entrega o mesmo visual.
test('seção antiga do G3 recebe o acabamento por identificador e o campo preenchido manda', async () => {
  const { estiloDaSecaoComAcabamento, estruturaDoSite } = await import('../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts')
  const antiga = { id: 'g3-produtos', estilo: { disposicao: 'vitrine' } }
  const acabamento = estiloDaSecaoComAcabamento(antiga)
  assert.equal(acabamento.apresentacao, 'vitrine-de-paineis')
  assert.equal(acabamento.rotuloNumerado, '02 / PRODUTOS')
  assert.equal(acabamento.alturaMinima, 1577)
  assert.equal(acabamento.disposicao, 'vitrine')
  // Preencher (mesmo vazio ou 0) desliga o padrão antigo.
  const editada = estiloDaSecaoComAcabamento({ id: 'g3-produtos', estilo: { rotuloNumerado: '', alturaMinima: 0, apresentacao: 'comum' } })
  assert.equal(editada.rotuloNumerado, '')
  assert.equal(editada.alturaMinima, 0)
  assert.equal(editada.apresentacao, 'comum')
  // Seção com outro identificador não ganha nada.
  assert.equal(estiloDaSecaoComAcabamento({ id: 'minha-secao', estilo: undefined }), undefined)

  const g3 = [{ id: 'g3-abertura' }, { id: 'g3-empresa' }]
  assert.equal(estruturaDoSite({}, g3), 'institucional-em-colunas')
  assert.equal(estruturaDoSite({}, [{ id: 'acai-da-thais-inicio' }, { id: 'cardapio' }]), 'loja-de-cardapio')
  assert.equal(estruturaDoSite({}, [{ id: 'a', estilo: { apresentacao: 'abertura-de-loja' } }]), 'loja-de-cardapio')
  assert.equal(estruturaDoSite({}, [{ id: 'a', estilo: { apresentacao: 'fechamento-em-faixa' } }]), 'institucional-em-colunas')
  assert.equal(estruturaDoSite({}, [{ id: 'a' }, { id: 'b' }]), 'padrao')
  assert.equal(estruturaDoSite({ estruturaDoSite: 'padrao' }, g3), 'padrao')
})

test('os modelos G3 e Açaí preenchem os campos de acabamento sem depender dos identificadores antigos', async () => {
  const { criarSiteG3Institucional } = await import('../../../../../../frontend/sites-gerados/modelos/modelo-g3-institucional.ts')
  const { criarSiteAcaiDaThais } = await import('../../../../../../frontend/sites-gerados/modelos/modelo-acai-da-thais.ts')
  const { estiloDaSecaoComAcabamento, destacaUltimaLinha } = await import('../../../../../../frontend/sites-gerados/documento-do-site/modelo-site.ts')
  const g3 = criarSiteG3Institucional()
  assert.equal(g3.aparencia.estruturaDoSite, 'institucional-em-colunas')
  for (const secao of g3.paginas[0].secoes) {
    // Sem o padrão por identificador, o estilo da seção já traz o acabamento escolhido.
    const semPadrao = { ...secao, id: 'outro-id' }
    assert.deepEqual(estiloDaSecaoComAcabamento(semPadrao), secao.estilo, secao.id)
  }
  assert.deepEqual(g3.paginas[0].secoes.map((secao) => secao.estilo.apresentacao), ['abertura-com-marca', undefined, 'vitrine-de-paineis', 'titulo-e-lista-numerada', 'fechamento-em-faixa'])
  assert.equal(g3.paginas[0].secoes[1].estilo.rotuloNumerado, '01 / A EMPRESA')

  const acai = criarSiteAcaiDaThais()
  assert.equal(acai.aparencia.estruturaDoSite, 'loja-de-cardapio')
  assert.equal(acai.paginas[0].secoes[0].estilo.apresentacao, 'abertura-de-loja')
  const titulo = acai.paginas[0].secoes[0].componentes[0]
  assert.equal(titulo.estilo.destacarUltimaLinha, true)
  assert.equal(destacaUltimaLinha({ ...titulo, id: 'outro', estilo: undefined }), false)
  assert.equal(destacaUltimaLinha({ ...titulo, estilo: undefined }), true, 'site antigo sem o campo segue destacando')
})
