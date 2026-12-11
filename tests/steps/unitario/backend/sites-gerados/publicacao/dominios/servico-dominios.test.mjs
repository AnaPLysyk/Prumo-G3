// Testes unitários do serviço de domínios personalizados.
// # Identificador: FEAT-DOMINIO-002
// Módulo: sites-gerados/publicacao/dominios
// Camada: backend
// Objetivo: garantir que o fluxo de adicionar, verificar, remover e resolver domínios funcione
// corretamente, incluindo limites por plano, unicidade global e isolamento multi-tenant.

import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.API_HOST = '127.0.0.1'
process.env.ADMIN_EMAIL = 'admin@dominio-teste.local'
process.env.ADMIN_PASSWORD = 'senha-forte-da-admin-local'
process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-trinta-e-dois-caracteres'
process.env.AUTH_LIMITE_TENTATIVAS = '50'

const { RepositorioPlataformaEmMemoria } = await import('../../../../../../../backend/compartilhado/banco/repositorio-plataforma.ts')
const { ServicoDominios, ErroDominio } = await import('../../../../../../../backend/sites-gerados/publicacao/dominios/servico-dominios.ts')
const { provedorEmMemoria } = await import('../../../../../../../backend/sites-gerados/publicacao/dominios/provedor-render.ts')

function criarCenario() {
  const repositorio = new RepositorioPlataformaEmMemoria()
  const provedor = provedorEmMemoria()
  const servico = new ServicoDominios(repositorio, provedor)
  return { repositorio, provedor, servico }
}

async function criarContaComSite(repositorio, nome = 'Teste') {
  const usuarioId = crypto.randomUUID()
  const portfolioId = crypto.randomUUID()
  await repositorio.criarUsuarioComPortfolio(
    { id: usuarioId, nome, email: `${nome.toLowerCase()}@teste.local`, senhaHash: 'hash', papel: 'usuario', status: 'ativo', criadoEm: new Date().toISOString() },
    { id: portfolioId, usuarioId, endereco: nome.toLowerCase(), conteudo: { paginas: [], tipo: 'portfolio' }, publicado: true, emExemplos: false, revisao: 1, atualizadoEm: new Date().toISOString() },
  )
  // Configura plano com domínio disponível
  const planoId = 'essencial'
  await repositorio.salvarPlano({
    id: planoId, nome: 'Essencial', descricao: 'Teste', valorCentavos: 1990, periodicidade: 'mensal',
    limiteSitesPublicados: 1, valorCriacaoCentavos: 0, limiteManutencao: 0, servicosInclusos: [],
    dominioProprioDisponivel: true, limiteDominiosPorSite: 3, limiteDominiosPorConta: 5,
    disponivel: true, atualizadoEm: new Date().toISOString(),
  })
  await repositorio.salvarAssinatura({
    id: crypto.randomUUID(), usuarioId, planoId, valorCentavos: 1990, periodicidade: 'mensal',
    limiteSitesPublicados: 1, status: 'ativa', criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(),
  })
  return { usuarioId, portfolioId }
}

// --- Adicionar domínio ---

test('adicionarDominio: cria domínio com sucesso', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  const dominio = await servico.adicionarDominio(usuarioId, portfolioId, 'marca.com.br')

  assert.equal(dominio.nome, 'marca.com.br')
  assert.equal(dominio.tipoDominio, 'apex')
  assert.equal(dominio.statusVerificacao, 'pendente')
  assert.equal(dominio.ehPrincipal, true) // Primeiro domínio é automaticamente principal
  assert.ok(dominio.codigoVerificacao.startsWith('prumo-'))
})

test('adicionarDominio: normaliza o nome do domínio', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  const dominio = await servico.adicionarDominio(usuarioId, portfolioId, 'HTTPS://WWW.MARCA.COM.BR/')

  assert.equal(dominio.nome, 'marca.com.br')
})

test('adicionarDominio: rejeita domínio inválido', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  await assert.rejects(
    () => servico.adicionarDominio(usuarioId, portfolioId, 'invalido'),
    (err) => err instanceof ErroDominio && err.codigo === 'DOMINIO_INVALIDO',
  )
})

test('adicionarDominio: rejeita domínio já em uso por outra conta', async () => {
  const { repositorio, servico } = criarCenario()
  const conta1 = await criarContaComSite(repositorio, 'Conta1')
  const conta2 = await criarContaComSite(repositorio, 'Conta2')

  await servico.adicionarDominio(conta1.usuarioId, conta1.portfolioId, 'marca.com.br')

  await assert.rejects(
    () => servico.adicionarDominio(conta2.usuarioId, conta2.portfolioId, 'marca.com.br'),
    (err) => err instanceof ErroDominio && err.codigo === 'DOMINIO_EM_USO',
  )
})

test('adicionarDominio: rejeita domínio reservado da plataforma', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  await assert.rejects(
    () => servico.adicionarDominio(usuarioId, portfolioId, 'meu-servico.onrender.com'),
    (err) => err instanceof ErroDominio && err.codigo === 'DOMINIO_RESERVADO',
  )
})

test('adicionarDominio: respeita limite de domínios por site', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  // O plano de teste permite 3 domínios por site
  await servico.adicionarDominio(usuarioId, portfolioId, 'dom1.com')
  await servico.adicionarDominio(usuarioId, portfolioId, 'dom2.com')
  await servico.adicionarDominio(usuarioId, portfolioId, 'dom3.com')

  await assert.rejects(
    () => servico.adicionarDominio(usuarioId, portfolioId, 'dom4.com'),
    (err) => err instanceof ErroDominio && err.codigo === 'LIMITE_DE_DOMINIOS_SITE',
  )
})

// --- Remover domínio ---

test('removerDominio: remove com sucesso', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  const dominio = await servico.adicionarDominio(usuarioId, portfolioId, 'marca.com.br')
  await servico.removerDominio(usuarioId, dominio.id)

  const lista = await servico.listarDoPortfolio(usuarioId, portfolioId)
  assert.equal(lista.length, 0)
})

test('removerDominio: rejeita remoção por outro usuário', async () => {
  const { repositorio, servico } = criarCenario()
  const conta1 = await criarContaComSite(repositorio, 'Conta1')
  const conta2 = await criarContaComSite(repositorio, 'Conta2')

  const dominio = await servico.adicionarDominio(conta1.usuarioId, conta1.portfolioId, 'marca.com.br')

  await assert.rejects(
    () => servico.removerDominio(conta2.usuarioId, dominio.id),
    (err) => err instanceof ErroDominio && err.codigo === 'SEM_PERMISSAO',
  )
})

// --- Resolução multi-tenant ---

test('resolverPorDominio: resolve site pelo domínio verificado', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  const dominio = await servico.adicionarDominio(usuarioId, portfolioId, 'marca.com.br')
  // Simula verificação bem-sucedida
  await repositorio.atualizarDominioPersonalizado(dominio.id, { statusVerificacao: 'verificado' })

  const portfolio = await servico.resolverPorDominio('marca.com.br')
  assert.ok(portfolio)
  assert.equal(portfolio.id, portfolioId)
})

test('resolverPorDominio: não resolve domínio não verificado', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  await servico.adicionarDominio(usuarioId, portfolioId, 'marca.com.br')
  // Domínio permanece pendente

  const portfolio = await servico.resolverPorDominio('marca.com.br')
  assert.equal(portfolio, undefined)
})

test('resolverPorDominio: normaliza o nome na resolução', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  const dominio = await servico.adicionarDominio(usuarioId, portfolioId, 'marca.com.br')
  await repositorio.atualizarDominioPersonalizado(dominio.id, { statusVerificacao: 'verificado' })

  const portfolio = await servico.resolverPorDominio('HTTPS://WWW.MARCA.COM.BR/')
  // O www. é removido na normalização, então o domínio "marca.com.br" deve ser encontrado
  assert.ok(portfolio)
})

// --- Isolamento multi-tenant ---

test('listarDoPortfolio: não lista domínios de outro usuário', async () => {
  const { repositorio, servico } = criarCenario()
  const conta1 = await criarContaComSite(repositorio, 'Conta1')
  const conta2 = await criarContaComSite(repositorio, 'Conta2')

  await servico.adicionarDominio(conta1.usuarioId, conta1.portfolioId, 'marca.com.br')

  // Conta2 tenta acessar o portfolio da Conta1
  await assert.rejects(
    () => servico.listarDoPortfolio(conta2.usuarioId, conta1.portfolioId),
    (err) => err instanceof ErroDominio && err.codigo === 'PORTFOLIO_NAO_ENCONTRADO',
  )
})

// --- Definir principal ---

test('definirPrincipal: requer domínio verificado', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  const dominio = await servico.adicionarDominio(usuarioId, portfolioId, 'marca.com.br')

  await assert.rejects(
    () => servico.definirPrincipal(usuarioId, dominio.id),
    (err) => err instanceof ErroDominio && err.codigo === 'DOMINIO_NAO_VERIFICADO',
  )
})

test('definirPrincipal: define domínio como principal', async () => {
  const { repositorio, servico } = criarCenario()
  const { usuarioId, portfolioId } = await criarContaComSite(repositorio)

  const d1 = await servico.adicionarDominio(usuarioId, portfolioId, 'marca.com.br')
  const d2 = await servico.adicionarDominio(usuarioId, portfolioId, 'loja.marca.com.br')

  // Verifica ambos
  await repositorio.atualizarDominioPersonalizado(d1.id, { statusVerificacao: 'verificado' })
  await repositorio.atualizarDominioPersonalizado(d2.id, { statusVerificacao: 'verificado' })

  await servico.definirPrincipal(usuarioId, d2.id)

  const lista = await servico.listarDoPortfolio(usuarioId, portfolioId)
  const principal = lista.find(d => d.ehPrincipal)
  assert.ok(principal)
  assert.equal(principal.id, d2.id)
})
