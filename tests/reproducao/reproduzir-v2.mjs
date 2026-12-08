// Reprodução v2 dos três sites aprovados usando SOMENTE a tela de edição.
// Cada site nasce de uma conta comum recém-criada, recebe o modelo completo e,
// no caso do portfólio, todo o conteúdo real da Ana é digitado nos painéis
// (Conteúdo + prévia editável), como qualquer usuário faria. Nada de editar
// documento por fora, ids especiais ou código escondido.
import { chromium } from '@playwright/test'
import { writeFileSync, mkdirSync } from 'node:fs'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3333'
const SAIDA = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
mkdirSync(SAIDA, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.setDefaultTimeout(15_000)

const carimbo = Date.now().toString(36)
const resultados = []

async function criarConta(nome, slug) {
  // cada site nasce de uma conta comum nova: encerra a sessão anterior antes de abrir a tela inicial
  await page.goto(BASE + '/')
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear() })
  await page.goto(BASE + '/')
  await page.getByRole('tab', { name: 'Criar conta' }).click()
  await page.getByLabel('Nome completo').fill(nome)
  await page.getByLabel('E-mail').fill(`${slug}-${carimbo}@teste.local`)
  await page.getByLabel('Senha').fill('senha-segura-123')
  await page.getByRole('button', { name: 'Enviar código de confirmação' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar e criar conta' }).click()
  await page.locator('.site-editor').waitFor({ state: 'visible', timeout: 20_000 })
}

async function aplicarModelo(rotulo) {
  const modelos = page.getByRole('region', { name: 'Modelos completos' })
  await modelos.getByRole('button', { name: rotulo }).click()
  await page.locator('.site-editor__moldura .site-renderer').waitFor({ state: 'visible' })
}

// ----- helpers de edição pela UI -----
const previa = () => page.locator('.site-editor__moldura .site-renderer')

async function abrirSecao(titulo) {
  // volta da visão de propriedades, se estiver nela
  const voltar = page.locator('.propriedades button.voltar', { hasText: '← Seção' })
  if (await voltar.count()) await voltar.first().click()
  const linha = page.locator(`ol.estrutura > li > .linha > button.nome:has(> span:text-is("${titulo}"))`)
  await linha.evaluate((el) => el.click())
  await page.locator('.secao-aberta').waitFor({ state: 'visible' })
}

async function renomearSecao(novo) {
  await page.locator('.secao-aberta label.campo:has-text("Nome da seção") input').fill(novo)
}

async function rotuloDoMenu(valor) {
  const detalhes = page.locator('.secao-aberta details.detalhes:has(> summary:text-is("Detalhes da seção"))')
  if (!(await detalhes.evaluate((el) => el.open))) await detalhes.locator('summary').click()
  await detalhes.locator('label.campo:has-text("Nome curto no menu") input').fill(valor)
}

async function selecionarElemento(nome, ocorrencia = 0) {
  const voltar = page.locator('.propriedades button.voltar', { hasText: '← Seção' })
  if (await voltar.count()) await voltar.first().click()
  await page.locator(`ol.elementos button.nome:has-text("${nome}")`).nth(ocorrencia).evaluate((el) => el.click())
  await page.locator('.propriedades').waitFor({ state: 'visible' })
}

// Escreve num campo editável da prévia (contentEditable), como quem clica e digita.
async function escreverNaPrevia(seletor, valor) {
  const ok = await page.evaluate(({ seletor, valor }) => {
    const el = document.querySelector(seletor)
    if (!el) return false
    el.focus()
    el.innerText = valor
    el.blur()
    return true
  }, { seletor, valor })
  if (!ok) throw new Error(`campo da prévia não encontrado: ${seletor}`)
  await page.waitForTimeout(60)
}

const sel = '.site-componente.is-selecionado'
const editarTitulo = (v) => escreverNaPrevia(`${sel} > h3 > .site-editavel`, v)
const editarSubtitulo = (v) => escreverNaPrevia(`${sel} > small.site-componente__subtitulo > .site-editavel`, v)
const editarTexto = (v) => escreverNaPrevia(`${sel} > p > .site-editavel`, v)
const editarSelo = (v) => escreverNaPrevia(`${sel} > strong > .site-editavel`, v)
const editarTextoDeComponente = (v) => escreverNaPrevia('.site-componente--texto.is-selecionado > .site-editavel', v)
const editarRotuloDeLink = (v) => escreverNaPrevia('.site-componente--link.is-selecionado > .site-editavel', v)

async function campoDoPainel(rotulo, valor) {
  await page.locator('.propriedades label.campo').filter({ hasText: rotulo }).locator('input, textarea').first().fill(valor)
}

async function itensDoPainel(rotulo, linhas) {
  const detalhes = page.locator('.propriedades details.detalhes:has(> summary:text-is("Adicionar ou remover itens"))')
  if (!(await detalhes.evaluate((el) => el.open))) await detalhes.locator('summary').click()
  await detalhes.locator('label.campo').filter({ hasText: rotulo }).locator('textarea').fill(linhas.join('\n'))
}

async function publicar(slug) {
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await page.getByText('Alterações salvas e publicadas.').waitFor({ state: 'visible', timeout: 20_000 })
  const token = await page.evaluate(() => sessionStorage.getItem('portfolio_access_token'))
  const resposta = await page.request.get(BASE + '/api/v1/me/sites/rascunho', { headers: { Authorization: `Bearer ${token}` } })
  const corpo = await resposta.json()
  const endereco = corpo.endereco
  if (!endereco) throw new Error('publicação sem endereço: ' + JSON.stringify(corpo).slice(0, 200))
  resultados.push({ site: slug, endereco, url: `${BASE}/p/${endereco}` })
  console.log(`publicado ${slug} → /p/${endereco}`)
}

// ================= PORTFÓLIO (conteúdo real da Ana, digitado na UI) =================
await criarConta('Reprodução Portfólio', 'reproducao-portfolio')
await aplicarModelo(/Portfólio profissional/)
await previa().waitFor({ state: 'visible' })

// --- identificação do site ---
await escreverNaPrevia('.site-renderer__marca .site-editavel', 'Ana Paula de Lima Lysyk')
const blocoSite = page.locator('details.detalhes--site')
if (!(await blocoSite.evaluate((el) => el.open))) await blocoSite.locator('summary').click()
await blocoSite.locator('label.campo:has-text("Rodapé, à esquerda") input').fill('Ana Paula de Lima Lysyk · QA Analyst · Pleno · portfólio profissional')
// logotipo: a foto real da marca, enviada pelo botão de trocar logo da prévia
const [escolhedor] = await Promise.all([
  page.waitForEvent('filechooser'),
  previa().locator('[data-logo-acao="trocar"]').click(),
])
await escolhedor.setFiles('C:/Users/DELL/AppData/Local/Temp/ana-foto.jpg')
await page.waitForTimeout(400)

// --- Apresentação ---
await abrirSecao('Apresentação')
await selecionarElemento('Texto · Texto', 0)
await editarTextoDeComponente('Analista de Testes Pleno · QA Web, API e Automação')
await selecionarElemento('Texto · Texto', 1)
await editarTextoDeComponente('Oi, eu sou Ana.')
await selecionarElemento('Texto · Texto', 2)
await editarTextoDeComponente('Atuo com testes funcionais, exploratórios, APIs, integrações e regressão. Investigo o que acontece na interface, nos serviços e nos dados.')
await selecionarElemento('Texto · Texto', 3)
await editarTextoDeComponente('Uso Playwright e TypeScript para automatizar cenários e desenvolvo projetos pessoais para testar ideias. Aqui estão minha trajetória, meus projetos públicos e as decisões por trás deles.')
await selecionarElemento('Link · GitHub ↗')
await campoDoPainel('Endereço', 'https://github.com/AnaPLysyk')
await selecionarElemento('Link · LinkedIn ↗')
await campoDoPainel('Endereço', 'https://www.linkedin.com/in/ana-lysyk/')
await selecionarElemento('Link · Sua cidade · Brasil')
await editarRotuloDeLink('Rio Grande do Sul · Brasil')

// --- Sobre ---
await abrirSecao('Sobre')
await selecionarElemento('Texto · Texto', 1)
await editarTextoDeComponente('Trabalhei com fluxos críticos, APIs, integrações, banco de dados, logs, documentação e evidências. Em paralelo, desenvolvo automações e um laboratório próprio para avaliar ferramentas de QA e agentes de IA com cenários controlados.')
await selecionarElemento('Card · Projeto autoral')
await editarTitulo('Prumo QA')
await editarTexto('Projeto pessoal de engenharia de qualidade, com testes, evidências, contratos e ferramentas MCP. O código e as limitações conhecidas estão documentados no GitHub.')
await selecionarElemento('Card · Laboratório de testes')
await editarTitulo('Prumo QA Lab')
await selecionarElemento('Card · Comunicação técnica')
await editarTitulo('Arena TC · comunicação técnica')
await editarTexto('Apresentei “Do corpo negro ao computador quântico”, conectando física, tecnologia e computação de forma acessível.')
await selecionarElemento('Link · Assistir no YouTube ↗')
await campoDoPainel('Endereço', 'https://www.youtube.com/watch?v=h5PbhC7EE7s')
await selecionarElemento('Card · Reconhecimento em equipe')
await editarTitulo('TC Awards 2025 · 1º lugar em equipe')
await editarTexto('Testing Courses — plataforma gamificada de formação em QA, projeto vencedor do TC Awards e posteriormente adquirido pela Testing Company.')

// --- Competências ---
await abrirSecao('Competências')
await renomearSecao('O que faz parte do meu trabalho hoje.')
await rotuloDoMenu('Competências')
await selecionarElemento('Texto · Texto', 0)
await editarTextoDeComponente('Minha base está na análise e execução de testes, com contato constante com API, banco e investigação. Também trabalho com Playwright e TypeScript e sigo aprimorando cobertura, estabilidade e manutenção das suítes.')

// --- Projetos ---
await abrirSecao('Projetos')
await renomearSecao('Meus repositórios no GitHub.')
await rotuloDoMenu('Projetos')
await selecionarElemento('Link · github.com/seu-usuario ↗')
await editarRotuloDeLink('github.com/AnaPLysyk ↗')
await campoDoPainel('Endereço', 'https://github.com/AnaPLysyk')
await selecionarElemento('Projeto · Projeto principal')
await editarTitulo('Prumo QA')
await editarSelo('GitHub vinculado')
await campoDoPainel('Link do projeto ou repositório', 'https://github.com/AnaPLysyk/Prumo-QA-Releases')
await selecionarElemento('Projeto · Portfólio profissional')
await editarSelo('público')
await campoDoPainel('Link do projeto ou repositório', 'https://github.com/AnaPLysyk/ana-portifolio')
await selecionarElemento('Projeto · Laboratório de testes')
await editarTitulo('Prumo QA Lab')
await editarSelo('sem repositório vinculado')
await editarTexto('Ambiente de testes com requisitos fictícios, lacunas conhecidas e avaliações repetíveis. Uso critérios definidos antes da execução para distinguir o que foi detectado, o que falhou e o que não foi executado.\n\nNode.js, testes determinísticos, mutantes e relatórios que explicam o alcance e os limites das avaliações com e sem agentes de IA.')

// --- Experiência ---
await abrirSecao('Experiência')
await renomearSecao('Trajetória profissional.')
await rotuloDoMenu('Experiência')
await selecionarElemento('Experiência · Testes manuais → QA Analyst Pleno')
await campoDoPainel('Período', 'Jan 2025 — 05 out 2026')
await editarSubtitulo('Testing Company')
await itensDoPainel('Detalhes', [
  'Entrei na Testing Company trabalhando mais focada em testes manuais. No dia a dia, passei por projetos diferentes, desde documentação voltada para usuários até validação de produtos internos e sistemas de clientes.',
  'Com o tempo, fui assumindo cenários mais técnicos, envolvendo API, banco, integrações, logs, regressão e investigação de falhas. Um dos projetos que mais marcou meu crescimento foi o de emissão de identidade, com vários sistemas e integrações trabalhando juntos para atender fluxos de estados como Santa Catarina, Bahia e Tocantins. Foi nesse período que amadureci bastante como QA e comecei a desenvolver minha prática com automação usando Playwright e TypeScript.',
])
await selecionarElemento('Experiência · Tester Manual · Freelance')
await editarSubtitulo('uTest · Remoto')
await itensDoPainel('Detalhes', [
  'Na uTest, participei de projetos pontuais de teste manual. Eu explorava os fluxos, observava a experiência de uso e registrava os problemas encontrados com contexto, passos e evidências.',
  'Foi uma experiência importante para treinar meu olhar para detalhe e melhorar a forma de reportar bugs, pensando sempre em deixar a informação clara para quem precisaria entender e reproduzir o problema depois.',
])
await selecionarElemento('Experiência · Suporte técnico')
await editarSubtitulo('A9 Tecnologia')
await itensDoPainel('Detalhes', [
  'Na A9 Tecnologia, eu dava suporte a um sistema voltado para o setor de gastronomia. Atendia clientes, ensinava a usar o sistema, ajudava na instalação e configuração nas máquinas e também resolvia problemas de impressoras e do ambiente quando era necessário.',
  'Quando encontrava algum comportamento errado, eu testava, registrava o problema e repassava as informações para o time responsável. Foi ali que comecei a juntar atendimento, investigação e teste no mesmo trabalho — uma base que depois fez bastante sentido na minha transição para QA.',
])
await selecionarElemento('Experiência · Vendedora → Subgerente')
await editarSubtitulo('Sunglass Hut')
await itensDoPainel('Detalhes', [
  'Na Sunglass Hut, comecei como vendedora e depois fui promovida a subgerente. Além do atendimento e da rotina comercial, passei a apoiar a operação da loja e a parte administrativa no dia a dia.',
  'Como o gerente ficava em outra cidade, eu assumia bastante da organização local: acompanhava fechamento, preparava e enviava relatórios, apoiava a gestão da equipe e mantinha a comunicação com a gerência. Foi uma fase importante para desenvolver responsabilidade, organização e segurança para lidar com pessoas e prioridades.',
])
await selecionarElemento('Card · Análise e Desenvolvimento de Sistemas')
await editarSubtitulo('ETEP EAD · 1º semestre')
await selecionarElemento('Card · Inteligência Artificial')
await editarSubtitulo('ETEP EAD · Extensão em andamento')
await selecionarElemento('Card · Cursos e treinamentos internos')
await editarSubtitulo('Testing Company')

// --- Contato ---
await abrirSecao('Contato')
await selecionarElemento('Link · LinkedIn')
await campoDoPainel('Endereço', 'https://www.linkedin.com/in/ana-lysyk/')
await selecionarElemento('Link · GitHub')
await campoDoPainel('Endereço', 'https://github.com/AnaPLysyk')
await selecionarElemento('Link · WhatsApp')
await campoDoPainel('Endereço', 'https://wa.me/5551999917265')
await selecionarElemento('Link · E-mail')
await campoDoPainel('Endereço', 'mailto:lysykana@gmail.com')

await publicar('portfolio')

// ================= G3 =================
await criarConta('Reprodução G3', 'reproducao-g3')
await aplicarModelo(/G3 Institucional/)
await publicar('g3')

// ================= AÇAÍ =================
await criarConta('Reprodução Açaí', 'reproducao-acai')
await aplicarModelo(/Açaí da Thaís/)
// o site aprovado não pergunta entrega/retirada: desliga o mesmo campo que o usuário desligaria
await abrirSecao('Cardápio')
await selecionarElemento('WhatsApp')
const caixa = page.locator('.propriedades label.marcar:has-text("Perguntar entrega ou retirada") input')
if (await caixa.isChecked()) await caixa.uncheck()
await publicar('acai')

writeFileSync(SAIDA + '/enderecos-v2.json', JSON.stringify(resultados, null, 2))
console.log('enderecos-v2.json gravado')
await browser.close()